#!/usr/bin/env python3
"""Bounded approved Native Pi continuation. Never opens auth/key files.

Public program runs only on rig-control. It emits metadata, never native raw
errors, snapshots, session content, argv or environment. No prompt/queue writes.
Real apply also requires separately approved additive recovery snapshots.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile
import time
import urllib.request

RIG = '01M5RXBPHP0TYSXFBG2X517M2Q'
ALIAS = 'gpt-load-openai'
MODEL = 'gpt-6.1-sol'
OLD = 'openai/' + MODEL
NEW = ALIAS + '/' + MODEL
SEATS = [name + '@luhono' for name in [
    'architecture-collaborator', 'delivery-planning-planner',
    'agent-engineering-lead', 'agent-engineering-implementer',
    'frontend-engineering-lead', 'frontend-engineering-implementer',
    'independent-review-reviewer', 'infrastructure-engineering-lead',
    'infrastructure-engineering-implementer', 'knowledge-evidence-curator',
    'product-engineering-lead', 'product-engineering-implementer',
    'quality-engineering-gatekeeper',
    'security-engineering-gatekeeper',
]]
NATIVE_HOME = Path('/home/char0/.openrig')
REASON = 'GPT-Load provider migration; preserve exact Pi conversation'
OPERATOR = 'char0@rig-control'


class Refusal(Exception):
    """Only fixed, explicitly chosen non-secret reason codes are emitted."""


def require(condition, code):
    if not condition:
        raise Refusal(code)


def owned_dir(path, private=False):
    st = path.lstat()
    require(path.resolve() == path and stat.S_ISDIR(st.st_mode) and st.st_uid == os.getuid(), 'directory_invalid')
    if private:
        require(stat.S_IMODE(st.st_mode) == 0o700, 'directory_not_private')


def read_json(path, maximum=65536):
    st = path.lstat()
    require(path.resolve() == path and stat.S_ISREG(st.st_mode) and st.st_uid == os.getuid(), 'metadata_file_invalid')
    require(st.st_size <= maximum, 'metadata_size_invalid')
    return json.loads(path.read_bytes())


def digest_file(path, size=None):
    digest = hashlib.sha256()
    remaining = path.stat().st_size if size is None else size
    require(remaining <= 67108864, 'history_size_invalid')
    with path.open('rb') as stream:
        while remaining:
            part = stream.read(min(remaining, 1048576))
            require(bool(part), 'history_prefix_missing')
            digest.update(part)
            remaining -= len(part)
    return digest.hexdigest()


def history_metadata(path):
    """Internal metadata extraction only; no transcript caching or text output."""
    require(path.resolve() == path and path.is_file() and path.stat().st_size <= 67108864, 'history_file_invalid')
    calls, results = set(), set()
    header, model, last_role, last_stop = None, None, None, None
    assistant_model, assistant_api, assistant_output = None, None, None
    with path.open() as stream:
        while True:
            raw = stream.readline(2097153)
            if not raw:
                break
            require(len(raw) <= 2097152, 'history_record_too_large')
            entry = json.loads(raw)
            if header is None:
                header = entry
                require(header.get('type') == 'session', 'history_header_invalid')
            if entry.get('type') == 'model_change':
                model = (entry.get('provider'), entry.get('modelId'))
            m = entry.get('message', {})
            if not isinstance(m, dict):
                continue
            role = m.get('role')
            if role:
                last_role = role
            if role == 'assistant':
                last_stop = m.get('stopReason')
                assistant_model = (m.get('provider'), m.get('model'))
                assistant_api = m.get('api')
                usage = m.get('usage', {})
                assistant_output = usage.get('output') if isinstance(usage, dict) else None
                content = m.get('content', [])
                for part in content if isinstance(content, list) else []:
                    if isinstance(part, dict) and part.get('type') == 'toolCall' and isinstance(part.get('id'), str):
                        calls.add(part['id'])
            if role == 'toolResult' and isinstance(m.get('toolCallId'), str):
                results.add(m['toolCallId'])
    return {'header': header, 'model': model, 'lastRole': last_role,
            'lastStop': last_stop, 'pendingTools': len(calls - results),
            'assistantModel': assistant_model, 'assistantApi': assistant_api,
            'assistantOutput': assistant_output}


def process_observation(seat):
    result = subprocess.run(['tmux', 'list-panes', '-t', '=' + seat, '-F', '#{pane_pid}'],
                            capture_output=True, timeout=5)
    roots = [int(x) for x in result.stdout.split()]
    require(result.returncode == 0 and len(roots) == 1, 'pane_ambiguous')
    processes = {}
    for item in Path('/proc').iterdir():
        if not item.name.isdigit():
            continue
        try:
            value = (item / 'stat').read_text()
            fields = value[value.rfind(')') + 2:].split()
            processes[int(item.name)] = {'ppid': int(fields[1]), 'state': fields[0]}
        except (OSError, ValueError, IndexError):
            continue
    selected = set(roots)
    while True:
        expanded = selected | {pid for pid, meta in processes.items() if meta['ppid'] in selected}
        if expanded == selected:
            break
        selected = expanded
    executables, inodes, pi_pids = [], set(), []
    for pid in sorted(selected):
        proc = Path('/proc') / str(pid)
        require(pid in processes and processes[pid]['state'] != 'Z', 'process_exited')
        executable = (proc / 'exe').resolve().name
        executables.append(executable)
        if executable == 'pi':
            pi_pids.append(pid)
        # No environment reads or raw argv output. Executable/socket metadata.
        for fd in (proc / 'fd').iterdir():
            try:
                match = re.fullmatch(r'socket:\[(\d+)\]', os.readlink(fd))
                if match:
                    inodes.add(match.group(1))
            except OSError:
                pass
    established = 0
    for protocol in ['tcp', 'tcp6']:
        for line in (Path('/proc/net') / protocol).read_text().splitlines()[1:]:
            fields = line.split()
            if len(fields) > 9 and fields[9] in inodes and fields[3] == '01':
                established += 1
    return {'panePid': roots[0], 'processCount': len(selected),
            'executables': executables, 'establishedTcp': established,
            'piPid': pi_pids[0] if len(pi_pids) == 1 else None}


def runtime_selection(seat, session_file, expected_model, expected_trust):
    # Read ONLY this canonical seat's managed Pi child's argv internally.
    # Native buildPiChildArgs never passes keys in argv; no argv is emitted or
    # cached. Compare fixed model/session/trust flags; discard everything else.
    observation = process_observation(seat)
    pid = observation.get('piPid')
    require(type(pid) is int and pid > 0, 'pi_process_not_unique')
    proc = Path('/proc') / str(pid)
    require((proc / 'exe').resolve().name == 'pi', 'pi_process_changed')
    raw = (proc / 'cmdline').read_bytes()
    require(len(raw) <= 262144, 'pi_arguments_too_large')
    args = raw.split(b'\0')
    def value(flag):
        token = flag.encode()
        require(args.count(token) == 1 and args.index(token) + 1 < len(args), 'pi_argument_missing_or_ambiguous')
        return args[args.index(token) + 1]
    require(value('--model') == expected_model.encode(), 'pi_model_argument_mismatch')
    require(value('--session') == str(session_file).encode(), 'pi_session_argument_mismatch')
    require(value('--mode') == b'rpc', 'pi_not_rpc')
    require(expected_trust in ['approve', 'no-approve'], 'original_resource_trust_unknown')
    require(('--' + expected_trust).encode() in args and ('--' + ('approve' if expected_trust == 'no-approve' else 'no-approve')).encode() not in args, 'pi_resource_trust_mismatch')
    require(b'--fork' not in args and b'--resume' not in args and not any(x == b'--api-key' or x.startswith(b'--api-key=') for x in args), 'pi_arguments_not_exact_safe_resume')
    return {'processModelArgumentVerified': True, 'exactSessionArgumentVerified': True,
            'resourceTrustArgumentVerified': True, 'credentialArgumentAbsent': True}


class Native:
    def cli(self, arguments, raw=False, timeout=45):
        env = {'HOME': '/home/char0', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'LANG': 'C.UTF-8'}
        result = subprocess.run(['/usr/local/bin/rig'] + arguments, env=env,
                                capture_output=True, timeout=timeout)
        require(result.returncode == 0 and len(result.stdout) <= 4194304, 'native_command_failed')
        return result.stdout if raw else json.loads(result.stdout)

    def status(self, seat):
        return self.cli(['seat', 'status', seat, '--json'])

    def roster(self):
        # --rig on ps filters by rig NAME, unlike launch's rig-ID argument.
        data = self.cli(['ps', '--no-cleanup', '--nodes', '--rig', 'luhono', '--json',
                         '--fields', 'rigId,canonicalSessionName,runtime,model,lifecycleState,agentActivity'])
        require(data.get('totalNodes') == 14 and not data.get('truncated'), 'fleet_roster_changed')
        entries = data.get('entries', [])
        require(len(entries) == 14 and {x.get('canonicalSessionName') for x in entries} == set(SEATS), 'fleet_roster_changed')
        require(all(x.get('rigId') == RIG and x.get('runtime') == 'pi' for x in entries), 'fleet_identity_or_runtime_changed')
        return {x['canonicalSessionName']: x for x in entries}

    def plan(self, logical, snapshot=None):
        args = ['launch', RIG, logical, '--plan', '--json']
        if snapshot:
            args += ['--snapshot-id', snapshot]
        value = self.cli(args)
        require(value.get('ok') and value.get('planOnly') and value.get('nonTargetEffects') == {'mode': 'unchanged', 'reason': None, 'affected': []}, 'native_plan_not_narrow')
        return value

    def snapshot(self, snapshot):
        require(bool(re.fullmatch(r'[0-9A-HJKMNP-TV-Z]{26}', snapshot)), 'snapshot_id_invalid')
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req, fp, code, msg, headers, newurl):
                return None
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
        with opener.open('http://127.0.0.1:7433/api/rigs/' + RIG + '/snapshots/' + snapshot, timeout=10) as response:
            raw = response.read(4194305)
        require(len(raw) <= 4194304, 'snapshot_size_invalid')
        value = json.loads(raw)
        require(value.get('id') == snapshot and value.get('rigId') == RIG, 'snapshot_scope_invalid')
        return value

    def set_model(self, seat):
        value = self.cli(['seat', 'set-model', seat, '--model', NEW, '--reason', REASON,
                          '--operator', OPERATOR, '--json'])
        require(value.get('ok') is True, 'model_pin_failed')

    def capture_snapshot(self):
        # CLI creation has no --json flag. Capture only its fixed receipt ID.
        text = self.cli(['snapshot', RIG], raw=True).decode('utf-8')
        matches = re.findall(r'^Snapshot created: ([0-9A-HJKMNP-TV-Z]{26})$', text, re.M)
        require(len(matches) == 1, 'snapshot_receipt_missing')
        return matches[0]

    def stop(self, seat):
        value = self.cli(['seat', 'stop', seat, '--reason', REASON,
                          '--operator', OPERATOR, '--json'])
        require(value.get('ok') is True, 'native_stop_failed')

    def resume(self, logical, snapshot):
        value = self.cli(['launch', RIG, logical, '--snapshot-id', snapshot, '--json'], timeout=140)
        require(value.get('ok') is True and value.get('snapshotSelection', {}).get('snapshotId') == snapshot, 'native_resume_failed')
        launched = value.get('launched', [])
        require(len(launched) == 1 and launched[0].get('logicalId') == logical and launched[0].get('status') == 'resumed', 'native_did_not_resume_exactly')
        require(not value.get('held') and not value.get('alreadyRunning') and not value.get('failedTargets'), 'native_resume_not_narrow')
        return value


def snapshot_session(snapshot, logical, sidecar, expected_model):
    data = snapshot['data']
    nodes = [x for x in data['nodes'] if x.get('logicalId') == logical]
    require(len(nodes) == 1, 'snapshot_node_ambiguous')
    node = nodes[0]
    require(node.get('runtime') == 'pi' and node.get('model') == expected_model, 'snapshot_model_mismatch')
    occupant = data.get('activeOccupantsByNode', {}).get(node['id'])
    require(isinstance(occupant, dict) and occupant.get('kind') == 'resolved', 'snapshot_occupant_ambiguous')
    sessions = [s for s in data['sessions'] if s.get('id') == occupant.get('sessionId')]
    require(len(sessions) == 1, 'snapshot_session_ambiguous')
    session = sessions[0]
    require(session.get('resumeType') == 'pi_session_file' and session.get('resumeToken') == sidecar.get('sessionFile') and bool(session.get('resumeToken')), 'snapshot_session_not_exact')
    # Force honest session-file continuation, never a fresh/checkpoint policy.
    require(session.get('restorePolicy') == 'resume_if_possible', 'snapshot_policy_not_resume')
    return node, session


def permission_signature(status):
    p = status.get('permissions', {})
    return {'selectionState': p.get('selectionState'), 'desired': p.get('desired'),
            'effective': p.get('effective'), 'resourceTrust': p.get('lastLaunchArguments', {}).get('value')}


def before_stop(native, seat, expected_model, recorded_model=None):
    require(seat in SEATS and len(SEATS) == 14 and len(set(SEATS)) == 14, 'seat_not_approved')
    owned_dir(NATIVE_HOME, True)
    directory = NATIVE_HOME / 'state/pi' / seat
    owned_dir(directory)
    sidecar = read_json(directory / 'runner-state.json')
    require(sidecar.get('ready') is True and not sidecar.get('exited') and bool(sidecar.get('launchId')), 'runner_not_ready')
    path = Path(sidecar.get('sessionFile', ''))
    require(path.is_absolute() and path.is_relative_to(directory / 'sessions'), 'session_path_out_of_scope')
    before = path.stat()
    history = history_metadata(path)
    require(history['header'].get('id') == sidecar.get('sessionId'), 'session_identity_mismatch')
    require(history['lastRole'] == 'assistant' and history['lastStop'] in ['stop', 'error', 'aborted', 'length'] and history['pendingTools'] == 0, 'work_not_quiescent')
    require(history['model'] == tuple((recorded_model or expected_model).split('/', 1)), 'recorded_model_mismatch')
    observation = process_observation(seat)
    require(set(observation['executables']) <= {'bash', 'node', 'pi'} and observation['executables'].count('pi') == 1 and observation['establishedTcp'] == 0, 'active_process_or_connection')
    status = native.status(seat)
    require(status.get('rig_id') == RIG and status.get('runtime') == 'pi' and status.get('current_occupant') == seat and status.get('session_status') == 'running' and status.get('startup_status') == 'ready', 'native_occupant_not_ready')
    require(status.get('launch_cwd') == history['header'].get('cwd'), 'native_cwd_mismatch')
    roster = native.roster()
    require(roster[seat].get('model') == expected_model and roster[seat].get('lifecycleState') == 'running', 'live_pin_changed')
    activity = roster[seat].get('agentActivity', {})
    require(activity.get('stale') is True or activity.get('state') in ['idle', 'unknown'], 'active_runtime_signal')
    # Stale hooks never become an idle claim: independent positive history /
    # process / connection evidence is mandatory, then sample stability again.
    time.sleep(2)
    after = path.stat()
    require((before.st_ino, before.st_size, before.st_mtime_ns) == (after.st_ino, after.st_size, after.st_mtime_ns), 'history_changed_during_preflight')
    again = process_observation(seat)
    require(again == observation, 'processes_changed_during_preflight')
    return {'sidecar': sidecar, 'path': path, 'history': history, 'status': status,
            'roster': roster, 'size': before.st_size, 'digest': digest_file(path),
            'logical': status['logical_id'], 'panePid': observation['panePid']}


class Journal:
    def __init__(self, seat):
        directory = NATIVE_HOME / 'backups/gpt-load-provider-v1'
        owned_dir(directory, True)
        self.path = directory / ('activation-' + seat + '.json')
        require(not self.path.exists() and not self.path.is_symlink(), 'activation_receipt_exists')
        self.data = {'schema': 'gpt-load-native-migration/v1', 'rigId': RIG,
                     'seat': seat, 'oldModel': OLD, 'newModel': NEW,
                     'stage': 'preflight', 'lifecycleChanged': False}
        self.write()

    def write(self, **fields):
        self.data.update(fields)
        self.data['updatedAt'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        fd, temporary = tempfile.mkstemp(prefix='.gpt-load-activation-', dir=self.path.parent)
        try:
            os.fchmod(fd, 0o600)
            with os.fdopen(fd, 'wb') as stream:
                stream.write((json.dumps(self.data, indent=2) + '\n').encode())
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(temporary, self.path)
            directory = os.open(self.path.parent, os.O_RDONLY | os.O_DIRECTORY)
            try:
                os.fsync(directory)
            finally:
                os.close(directory)
        finally:
            Path(temporary).unlink(missing_ok=True)


def migrate(seat, native=None, journal_class=Journal):
    native = native or Native()
    require(seat in SEATS, 'seat_not_approved')
    before = before_stop(native, seat, OLD)
    logical = before['logical']
    plan = native.plan(logical)
    original_snapshot = native.snapshot(plan['snapshotSelection']['snapshotId'])
    node, prior_session = snapshot_session(original_snapshot, logical, before['sidecar'], OLD)
    journal = journal_class(seat)
    journal.write(stage='validated_before_pin', originalNativeSessionId=prior_session['id'],
                  piSessionId=before['sidecar']['sessionId'], originalRunnerLaunchId=before['sidecar']['launchId'],
                  historyFileHash=hashlib.sha256(str(before['path']).encode()).hexdigest(),
                  historyPrefixBytes=before['size'], historyPrefixSha256=before['digest'],
                  originalSnapshotId=original_snapshot['id'], originalPanePid=before['panePid'])
    try:
        native.set_model(seat)
        journal.write(stage='model_pinned')
        snapshot_id = native.capture_snapshot()
        journal.write(stage='snapshot_captured', resumeSnapshotId=snapshot_id)
        snapshot = native.snapshot(snapshot_id)
        _, captured_session = snapshot_session(snapshot, logical, before['sidecar'], NEW)
        require(captured_session['id'] == prior_session['id'], 'occupant_changed_before_stop')
        native.plan(logical, snapshot_id)
        # Recheck original history/process immediately before the destructive
        # Native stop; model pin changed, active process has NOT switched yet.
        now = before_stop(native, seat, NEW, recorded_model=OLD)
        require(now['sidecar']['launchId'] == before['sidecar']['launchId'] and now['path'] == before['path'] and now['digest'] == before['digest'], 'conversation_changed_before_stop')
        native.stop(seat)
        journal.write(stage='stopped', lifecycleChanged=True)
        native.resume(logical, snapshot_id)
        journal.write(stage='native_resumed')
        after = read_json(NATIVE_HOME / 'state/pi' / seat / 'runner-state.json')
        require(after.get('ready') is True and not after.get('exited') and after.get('launchId') != before['sidecar']['launchId'], 'new_runner_not_proven')
        require(after.get('sessionFile') == str(before['path']) and after.get('sessionId') == before['sidecar']['sessionId'], 'conversation_identity_changed')
        require(digest_file(before['path'], before['size']) == before['digest'], 'history_prefix_changed')
        history = history_metadata(before['path'])
        # Pi1.4.0 intentionally does NOT append model_change for an existing
        # session when --model overrides it. Both installed binaries reproduce
        # this offline via get_state. Do not require a fictitious new marker.
        selection = runtime_selection(seat, before['path'], NEW,
                                      permission_signature(before['status'])['resourceTrust'])
        require(selection.get('processModelArgumentVerified') is True, 'new_model_selection_not_verified')
        assistant_observed = history['assistantModel'] == (ALIAS, MODEL)
        call_observed = (assistant_observed and history['assistantApi'] == 'openai-responses'
                         and history['lastStop'] == 'stop'
                         and type(history['assistantOutput']) is int and history['assistantOutput'] > 0)
        current = native.status(seat)
        require(current.get('current_occupant') == seat and current.get('session_status') == 'running' and current.get('startup_status') == 'ready', 'resumed_native_not_ready')
        require(permission_signature(current) == permission_signature(before['status']), 'permissions_drifted')
        roster = native.roster()
        require(roster[seat].get('model') == NEW and roster[seat].get('lifecycleState') == 'running', 'resumed_pin_not_ready')
        require(all(roster[s].get('model') == before['roster'][s].get('model') and roster[s].get('lifecycleState') == before['roster'][s].get('lifecycleState') for s in SEATS if s != seat), 'sibling_selection_or_lifecycle_changed')
        result = {'status': 'verified', 'seat': seat, 'model': NEW,
                  'resumeSnapshotId': snapshot_id, 'samePiConversation': True,
                  'historyPrefixPreserved': True, 'newRunnerReady': True,
                  'processModelArgumentVerified': True,
                  'providerSelectionEvidence': 'explicit-model-argv + launch-scoped-ready; installed-binary restored-session RPC regression',
                  'recordedAssistantProviderObserved': assistant_observed,
                  'liveAssistantCallVerified': call_observed, 'permissionsPreserved': True,
                  'siblingPinsAndLifecyclePreserved': True, 'lifecycleChanged': True,
                  'syntheticGenerationRequests': 0, 'queueEdited': False}
        journal.write(stage='verified', newRunnerLaunchId=after['launchId'], **result)
        return result
    except Refusal as error:
        journal.write(status='halted', reasonCode=str(error))
        raise
    except Exception:
        journal.write(status='halted', reasonCode='unexpected_sanitized_failure')
        raise Refusal('unexpected_sanitized_failure')


if __name__ == '__main__':
    try:
        require(len(sys.argv) == 3 and sys.argv[1] in ['--preflight-only', '--apply-approved'], 'arguments_invalid')
        seat = sys.argv[2]
        if sys.argv[1] == '--preflight-only':
            native = Native()
            value = before_stop(native, seat, OLD)
            plan = native.plan(value['logical'])
            snapshot = native.snapshot(plan['snapshotSelection']['snapshotId'])
            snapshot_session(snapshot, value['logical'], value['sidecar'], OLD)
            print(json.dumps({'status': 'preflight_passed', 'seat': seat,
                              'snapshotHasExactResumePolicy': True,
                              'sameSessionHeader': True, 'unmatchedTools': 0,
                              'toolSubprocesses': 0, 'establishedTcpSockets': 0,
                              'historyStableSeconds': 2, 'lifecycleChanged': False}))
        else:
            print(json.dumps(migrate(seat)))
    except Refusal as error:
        print(json.dumps({'status': 'halted', 'reasonCode': str(error)}))
        sys.exit(1)
    except Exception:
        print(json.dumps({'status': 'halted', 'reasonCode': 'unexpected_sanitized_failure'}))
        sys.exit(1)
