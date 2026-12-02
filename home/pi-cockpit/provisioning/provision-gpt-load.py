#!/usr/bin/env python3
"""Approved, secret-internal key-only provisioning. No lifecycle or queue changes.

The real credential travels only in HTTPS headers or encrypted SSH stdin, never
argv/environment/output. Subprocess diagnostics are intentionally not replayed.
"""
import base64
import copy
import hashlib
import importlib.util
import inspect
import json
import os
from pathlib import Path
import shlex
import stat
import subprocess
import sys
import tempfile

HERE = Path(__file__).parent
ALIAS = 'gpt-load-openai'
MODEL = 'gpt-6.1-sol'
BASE = 'https://gpt-load.luhono.com/v1'
SEATS = [name + '@luhono' for name in [
    'architecture-collaborator', 'delivery-planning-planner',
    'agent-engineering-lead', 'agent-engineering-implementer',
    'frontend-engineering-lead', 'frontend-engineering-implementer',
    'independent-review-reviewer', 'infrastructure-engineering-lead',
    'infrastructure-engineering-implementer', 'knowledge-evidence-curator',
    'product-engineering-lead', 'product-engineering-implementer',
    'quality-engineering-gatekeeper', 'security-engineering-gatekeeper',
]]
SSH = ['ssh', '-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5',
       '-o', 'ForwardAgent=no', '-o', 'ClearAllForwardings=yes',
       '-o', 'PermitLocalCommand=no', '--', 'rig-control']
CATALOG = '/nix/store/p90syrijpqsy41izks3my779rqgv362g-pi-coding-agent-1.4.0/lib/node_modules/pi-monorepo/node_modules/@earendil-works/pi-ai/dist/providers/openai.models.js'
LOCAL_PI = '/nix/store/p90syrijpqsy41izks3my779rqgv362g-pi-coding-agent-1.4.0/bin/pi'


def catalog_model():
    # Public static catalog only; no auth/storage/provider initialization.
    script = "import {OPENAI_MODELS} from " + json.dumps(CATALOG) + ";" + """
const values=Array.isArray(OPENAI_MODELS)?OPENAI_MODELS:Object.values(OPENAI_MODELS);
const m=values.find(x=>x.id==='gpt-6.1-sol');if(!m)process.exit(1);
const fields=['id','name','api','reasoning','input','contextWindow','maxTokens',
'cost','thinkingLevelMap','compat','promptCache','inputLimits','samplingParams',
'samplingParamsByThinkingLevel'];
console.log(JSON.stringify(Object.fromEntries(fields.filter(k=>m[k]!==undefined).map(k=>[k,m[k]]))));
"""
    p = subprocess.run(['node', '--input-type=module', '-e', script],
                       capture_output=True, timeout=20)
    if p.returncode or len(p.stdout) > 32768:
        raise RuntimeError('catalog_invalid')
    model = json.loads(p.stdout)
    if model.get('id') != MODEL or model.get('api') != 'openai-responses':
        raise RuntimeError('catalog_invalid')
    return model


def config(model, reader):
    return {'providers': {ALIAS: {
        'baseUrl': BASE, 'api': 'openai-responses', 'apiKey': reader,
        'authHeader': True, 'models': [copy.deepcopy(model)],
    }}}


def checked_dir(path, private=False):
    st = path.lstat()
    if path.resolve() != path or not stat.S_ISDIR(st.st_mode) or st.st_uid != os.getuid():
        raise RuntimeError('directory_invalid')
    if private and stat.S_IMODE(st.st_mode) != 0o700:
        raise RuntimeError('directory_not_private')


def checked_config_dir(path):
    # Public provider configuration lives in a conventional0755 directory;
    # real credentials remain under their separately checked0700 ancestor.
    checked_dir(path)
    if stat.S_IMODE(path.stat().st_mode) & 0o022:
        raise RuntimeError('cockpit_config_directory_writable_by_others')


def absent(path):
    if path.exists() or path.is_symlink():
        raise RuntimeError('target_already_exists')


def sync_dir(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def publish_new(path, data):
    """Atomic no-replace publication; transient links live in a private ancestor."""
    fd, temporary = tempfile.mkstemp(prefix='.gpt-load-stage-', dir=path.parent)
    tmp = Path(temporary)
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.link(tmp, path, follow_symlinks=False)
    finally:
        tmp.unlink(missing_ok=True)
        sync_dir(path.parent)


def offline_probe(model, executable):
    """Fresh isolated in-memory Pi; no credentials/context/tools/network."""
    with tempfile.TemporaryDirectory(prefix='gpt-load-offline-') as tmp:
        root = Path(tmp)
        agent = root / 'agent'
        agent.mkdir(mode=0o700)
        data = config(model, 'synthetic-provider-validation-only')
        publish_new(agent / 'models.json', (json.dumps(data) + '\n').encode())
        env = {'HOME': str(root), 'PATH': '/usr/local/bin:/usr/bin:/bin',
               'PI_CODING_AGENT_DIR': str(agent), 'PI_OFFLINE': '1',
               'PI_SKIP_VERSION_CHECK': '1', 'TERM': 'dumb'}
        # Local Nix Pi is a wrapper and already provides its Node dependency.
        command = [executable, '--mode', 'rpc', '--offline', '--no-session',
                   '--no-extensions', '--no-mcp', '--no-skills',
                   '--no-prompt-templates', '--no-context-files', '--no-tools',
                   '--no-approve', '--provider', ALIAS, '--model', MODEL]
        request = b'{"id":"provider-probe","type":"get_state"}\n'
        p = subprocess.run(command, input=request, cwd=root, env=env,
                           capture_output=True, timeout=40)
        if p.returncode or len(p.stdout) > 1048576:
            raise RuntimeError('offline_pi_failed')
        responses = [json.loads(line) for line in p.stdout.split(b'\n') if line.strip()]
        record = next((x for x in responses if x.get('id') == 'provider-probe'), {})
        state = record.get('data', {})
        actual = state.get('model', {})
        if not record.get('success') or actual.get('provider') != ALIAS or actual.get('id') != MODEL:
            raise RuntimeError('offline_provider_not_selected')
        if actual.get('baseUrl') != BASE or state.get('messageCount') != 0:
            raise RuntimeError('offline_state_invalid')
        return {'status': 'passed', 'provider': ALIAS, 'model': MODEL,
                'api': actual.get('api'), 'messageCount': 0, 'networkAllowed': False}


def restored_selection_probe(model, executable):
    import subprocess
    # Entirely synthetic existing conversation; no real auth/context/network.
    with tempfile.TemporaryDirectory(prefix='gpt-load-restored-model-') as tmp:
        root = Path(tmp)
        agent = root / 'agent'
        agent.mkdir(mode=0o700)
        publish_new(agent / 'models.json', (json.dumps(config(model, 'synthetic-provider-validation-only')) + '\n').encode())
        session_id = '00000000-0000-7000-8000-000000000001'
        stamp = '2026-01-01T00:00:00.000Z'
        entries = [
            {'type': 'session', 'version': 3, 'id': session_id, 'timestamp': stamp, 'cwd': str(root)},
            {'type': 'model_change', 'id': '00000001', 'parentId': None, 'timestamp': stamp, 'provider': 'openai', 'modelId': MODEL},
            {'type': 'thinking_level_change', 'id': '00000002', 'parentId': '00000001', 'timestamp': stamp, 'thinkingLevel': 'medium'},
            {'type': 'message', 'id': '00000003', 'parentId': '00000002', 'timestamp': stamp, 'message': {'role': 'user', 'content': 'Synthetic fixture only.', 'timestamp': 1767225600000}},
            {'type': 'message', 'id': '00000004', 'parentId': '00000003', 'timestamp': stamp, 'message': {'role': 'assistant', 'content': [{'type': 'text', 'text': 'Fixture complete.'}], 'provider': 'openai', 'model': MODEL, 'api': 'openai-responses', 'stopReason': 'stop', 'timestamp': 1767225600001, 'usage': {'input': 0, 'output': 0, 'cacheRead': 0, 'cacheWrite': 0, 'totalTokens': 0, 'cost': {'input': 0, 'output': 0, 'cacheRead': 0, 'cacheWrite': 0, 'total': 0}}}},
        ]
        session = root / 'session.jsonl'
        original = (''.join(json.dumps(x) + '\n' for x in entries)).encode()
        publish_new(session, original)
        env = {'HOME': str(root), 'PATH': '/usr/local/bin:/usr/bin:/bin',
               'PI_CODING_AGENT_DIR': str(agent), 'PI_OFFLINE': '1',
               'PI_SKIP_VERSION_CHECK': '1', 'TERM': 'dumb'}
        command = [executable, '--mode', 'rpc', '--offline', '--session', str(session),
                   '--no-extensions', '--no-mcp', '--no-skills', '--no-prompt-templates',
                   '--no-context-files', '--no-tools', '--no-approve',
                   '--provider', ALIAS, '--model', MODEL]
        result = subprocess.run(command, input=b'{"id":"restore-selection-probe","type":"get_state"}\n',
                                env=env, cwd=root, capture_output=True, timeout=40)
        if result.returncode or len(result.stdout) > 1048576:
            raise RuntimeError('restored_selection_probe_failed')
        records = [json.loads(x) for x in result.stdout.split(b'\n') if x.strip()]
        reply = next((x for x in records if x.get('id') == 'restore-selection-probe'), {})
        state = reply.get('data', {})
        selected = state.get('model', {})
        after = session.read_bytes()
        model_changes = [x for x in map(json.loads, after.splitlines()) if x.get('type') == 'model_change']
        if not reply.get('success') or selected.get('provider') != ALIAS or selected.get('id') != MODEL or state.get('sessionId') != session_id or not after.startswith(original):
            raise RuntimeError('restored_selection_not_verified')
        return {'status': 'passed', 'rpcSelectedProvider': ALIAS, 'rpcSelectedModel': MODEL,
                'sameSession': True, 'originalPrefixPreserved': True,
                'lastModelChangeStillOldProvider': model_changes[-1].get('provider') == 'openai',
                'generationRequests': 0, 'networkAllowed': False}


def remote_install(packet, home=Path('/home/char0')):
    """Executed internally on fixed approved host. Never echo packet/exception."""
    created = []
    key_created = False
    receipt_dir = None
    receipt_owned = False
    try:
        os.umask(0o077)
        key = packet['key']
        if not isinstance(key, str) or not 1 <= len(key) <= 16384 or any(not 33 <= ord(c) <= 126 for c in key):
            raise RuntimeError('key_invalid')
        data = packet['config']
        provider = data.get('providers', {}).get(ALIAS, {})
        expected_reader = '!/usr/bin/cat /home/char0/.openrig/credentials/gpt-load.key'
        if set(data) != {'providers'} or set(data['providers']) != {ALIAS}:
            raise RuntimeError('config_scope_invalid')
        if provider.get('apiKey') != expected_reader or provider.get('baseUrl') != BASE or provider.get('api') != 'openai-responses':
            raise RuntimeError('config_invalid')
        if len(provider.get('models', [])) != 1 or provider['models'][0].get('id') != MODEL:
            raise RuntimeError('model_invalid')
        if not os.access('/usr/bin/cat', os.X_OK):
            raise RuntimeError('reader_unavailable')
        native = home / '.openrig'
        checked_dir(native, True)
        state = native / 'state'
        checked_dir(state)
        checked_dir(state / 'pi')
        credential_dir = native / 'credentials'
        if credential_dir.exists() or credential_dir.is_symlink():
            checked_dir(credential_dir, True)
        key_path = credential_dir / 'gpt-load.key'
        absent(key_path)
        targets = []
        for seat in SEATS:
            checked_dir(state / 'pi' / seat)
            directory = state / 'pi' / seat / 'agent'
            checked_dir(directory)
            target = directory / 'models.json'
            absent(target)
            targets.append(target)
        backups = native / 'backups'
        checked_dir(backups, True)
        receipt_dir = backups / 'gpt-load-provider-v1'
        absent(receipt_dir)
        encoded = (json.dumps(data, indent=2) + '\n').encode()
        digest = hashlib.sha256(encoded).hexdigest()
        # Every target and ancestor was checked before the first mutation.
        receipt_dir.mkdir(mode=0o700)
        receipt_owned = True
        sync_dir(backups)
        if not credential_dir.exists():
            credential_dir.mkdir(mode=0o700)
            sync_dir(native)
        publish_new(key_path, key.encode('ascii'))
        key_created = True
        for target in targets:
            publish_new(target, encoded)
            created.append(str(target))
        receipt = {'schema': 'gpt-load-provider-stage/v1', 'status': 'installed',
                   'host': 'rig-control', 'rig': 'luhono', 'provider': ALIAS,
                   'model': MODEL, 'keyCreated': True, 'modelsCreated': created,
                   'priorModelsAbsent': True, 'configSha256': digest,
                   'lifecycleChanged': False, 'authFilesTouched': False}
        publish_new(receipt_dir / 'receipt.json', (json.dumps(receipt, indent=2) + '\n').encode())
        return {'status': 'installed', 'keyCreated': True, 'modelsCreatedCount': len(created),
                'configSha256': digest, 'lifecycleChanged': False, 'authFilesTouched': False}
    except Exception:
        # No raw exception, packet, key, response or conversation in diagnostics.
        status = 'partial' if key_created or created else 'refused'
        result = {'status': status, 'keyCreated': key_created,
                  'modelsCreatedCount': len(created), 'lifecycleChanged': False}
        if receipt_owned and receipt_dir is not None and receipt_dir.is_dir():
            try:
                publish_new(receipt_dir / 'failure.json', (json.dumps(result) + '\n').encode())
            except Exception:
                pass
        return result


def standalone(functions, body):
    prelude = 'import os,sys,json,stat,tempfile,hashlib,copy\nfrom pathlib import Path\n'
    constants = 'ALIAS=' + repr(ALIAS) + '\nMODEL=' + repr(MODEL) + '\nBASE=' + repr(BASE) + '\nSEATS=' + repr(SEATS) + '\n'
    return prelude + constants + '\n'.join(inspect.getsource(f) for f in functions) + '\n' + body


def remote_script(script, packet=None, timeout=60):
    if packet is None:
        args = SSH + ['python3 -']
        payload = script.encode()
    else:
        # Program source in argv is PUBLIC; only the packet's stdin carries key.
        encoded = base64.b64encode(script.encode()).decode()
        args = SSH + ['python3 -c ' + shlex.quote("import base64;exec(base64.b64decode(" + repr(encoded) + "))")]
        payload = json.dumps(packet).encode()
    p = subprocess.run(args, input=payload, capture_output=True, timeout=timeout)
    if p.returncode or len(p.stdout) > 1048576:
        raise RuntimeError('remote_helper_failed')
    return json.loads(p.stdout)


def verify_stage(home, executable, cockpit=False):
    import subprocess
    if cockpit:
        models = [home / '.config/pi-cockpit/models.json']
        credential_dir = home / '.local/state/pi-cockpit/provider-keys'
    else:
        native = home / '.openrig'
        checked_dir(native, True)
        models = [native / 'state/pi' / seat / 'agent/models.json' for seat in SEATS]
        credential_dir = native / 'credentials'
    checked_dir(credential_dir, True)
    key = credential_dir / 'gpt-load.key'
    # Metadata only: do not read credential bytes in this verifier.
    st = key.lstat()
    if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_nlink != 1 or stat.S_IMODE(st.st_mode) != 0o600:
        raise RuntimeError('key_metadata_invalid')
    hashes = set()
    for path in models:
        st = path.lstat()
        if path.resolve() != path or not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_nlink != 1 or stat.S_IMODE(st.st_mode) != 0o600:
            raise RuntimeError('config_metadata_invalid')
        public_config = path.read_bytes()
        if len(public_config) > 32768:
            raise RuntimeError('config_size_invalid')
        hashes.add(hashlib.sha256(public_config).hexdigest())
        data = json.loads(public_config)
        provider = data.get('providers', {}).get(ALIAS, {})
        expected = '!/run/current-system/sw/bin/cat /home/char0/.local/state/pi-cockpit/provider-keys/gpt-load.key' if cockpit else '!/usr/bin/cat /home/char0/.openrig/credentials/gpt-load.key'
        if provider.get('apiKey') != expected or provider.get('baseUrl') != BASE or provider.get('api') != 'openai-responses' or provider.get('models', [{}])[0].get('id') != MODEL:
            raise RuntimeError('installed_config_invalid')
    if len(hashes) != 1:
        raise RuntimeError('profile_config_mismatch')
    # Isolated HOME/profile: copy PUBLIC model metadata + credential REFERENCE,
    # never actual auth.json/history/settings or credential bytes. SDK resolves
    # the command internally; its non-secret auth-check response is captured.
    with tempfile.TemporaryDirectory(prefix='gpt-load-auth-check-') as tmp:
        root = Path(tmp)
        agent = root / 'agent'
        agent.mkdir(mode=0o700)
        publish_new(agent / 'models.json', public_config)
        env = {'HOME': str(root), 'PATH': '/usr/local/bin:/usr/bin:/bin',
               'PI_CODING_AGENT_DIR': str(agent), 'PI_OFFLINE': '1',
               'PI_SKIP_VERSION_CHECK': '1', 'TERM': 'dumb'}
        command = [executable, 'auth', 'check', '--provider', ALIAS,
                   '--json', '--no-refresh', '--offline']
        result = subprocess.run(command, env=env, cwd=root, capture_output=True, timeout=30)
        if result.returncode or len(result.stdout) > 32768:
            raise RuntimeError('auth_resolution_not_verified')
        value = json.loads(result.stdout)
        if value.get('status') != 'ready' or value.get('provider') != ALIAS:
            raise RuntimeError('auth_resolution_not_ready')
    return {'status': 'verified', 'profiles': len(models), 'fileMode': '0600',
            'keyDirectoryMode': '0700', 'keyBytesReadByVerifier': False,
            'isolatedPiAuthCheck': 'ready', 'authFilesTouched': False,
            'lifecycleChanged': False}


def run_offline_probes(model):
    local = offline_probe(model, LOCAL_PI)
    script = standalone([config, sync_dir, publish_new, offline_probe],
                        'import subprocess\nprint(json.dumps(offline_probe(' + repr(model) + ',"/usr/local/bin/pi")))\n')
    remote = remote_script(script, timeout=60)
    if local.get('status') != 'passed' or remote.get('status') != 'passed':
        raise RuntimeError('offline_validation_failed')
    # Print only selected fixed metadata, never subprocess output/model objects.
    return {'localOfflineProbe': local, 'workOfflineProbe': remote}


def deploy(model):
    # Preflight cockpit before transferring anything to work.
    cockpit = Path('/home/char0/.config/pi-cockpit')
    # Configuration root is existing0755 (not a key directory). Preserve it;
    # require owner/no symlink/no other-write, then publish the new file0600.
    checked_config_dir(cockpit)
    target = cockpit / 'models.json'
    absent(target)
    if not os.access('/run/current-system/sw/bin/cat', os.X_OK):
        raise RuntimeError('local_reader_unavailable')
    spec = importlib.util.spec_from_file_location('credential_check', HERE / 'check-gpt-load.py')
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    key = helper.credential()
    if isinstance(key, bytes):
        key = key.decode('ascii')
    script = standalone([checked_dir, absent, sync_dir, publish_new, remote_install],
                        'try:\n packet=json.loads(sys.stdin.buffer.read(65537))\n result=remote_install(packet)\nexcept Exception:\n result={"status":"refused","keyCreated":False,"modelsCreatedCount":0}\nprint(json.dumps(result))\n')
    remote_config = config(model, '!/usr/bin/cat /home/char0/.openrig/credentials/gpt-load.key')
    result = remote_script(script, {'key': key, 'config': remote_config})
    if result.get('status') != 'installed' or result.get('modelsCreatedCount') != 14:
        # Only safe fixed status/count. Do not replay arbitrary remote payload.
        print(json.dumps({'status': 'halted', 'workKeyCreated': result.get('keyCreated') is True,
                          'workModelsCreatedCount': result.get('modelsCreatedCount') if isinstance(result.get('modelsCreatedCount'), int) else None}))
        raise RuntimeError('work_stage_incomplete')
    local_config = config(model, '!/run/current-system/sw/bin/cat /home/char0/.local/state/pi-cockpit/provider-keys/gpt-load.key')
    absent(target)
    publish_new(target, (json.dumps(local_config, indent=2) + '\n').encode())
    return {'status': 'installed', 'workProfiles': 14, 'workKeyTransferredVia': 'SSH stdin',
            'cockpitProviderAdded': True, 'cockpitModelSwitched': False,
            'authFilesTouched': False, 'fleetLifecycleChanged': False}


if __name__ == '__main__':
    try:
        if sys.argv[1:] == ['--test-offline']:
            print(json.dumps(run_offline_probes(catalog_model())))
        elif sys.argv[1:] == ['--test-restored-selection']:
            model = catalog_model()
            local = restored_selection_probe(model, LOCAL_PI)
            script = standalone([config, sync_dir, publish_new, restored_selection_probe],
                                'print(json.dumps(restored_selection_probe(' + repr(model) + ',"/usr/local/bin/pi")))\n')
            print(json.dumps({'local': local, 'work': remote_script(script, timeout=65)}))
        elif sys.argv[1:] == ['--verify-installed']:
            local = verify_stage(Path('/home/char0'), LOCAL_PI, True)
            script = standalone([checked_dir, sync_dir, publish_new, verify_stage],
                                'print(json.dumps(verify_stage(Path("/home/char0"),"/usr/local/bin/pi")))\n')
            work = remote_script(script, timeout=60)
            print(json.dumps({'cockpit': local, 'work': work}))
        elif sys.argv[1:] == ['--apply-approved']:
            model = catalog_model()
            run_offline_probes(model)
            print(json.dumps(deploy(model)))
        else:
            raise RuntimeError('argument_invalid')
    except Exception:
        print(json.dumps({'status': 'failed', 'detail': 'Sanitized failure; do not print raw credentials or subprocess diagnostics.'}))
        sys.exit(1)
