#!/usr/bin/env python3
"""Synthetic fixtures only. Does not open real credentials or connect to hosts."""
import contextlib
import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('provision', Path(__file__).with_name('provision-gpt-load.py'))
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)


class Provisioning(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.home = Path(self.temp.name)
        native = self.home / '.openrig'
        native.mkdir(mode=0o700)
        (native / 'state').mkdir()
        (native / 'state/pi').mkdir()
        (native / 'backups').mkdir(mode=0o700)
        for seat in p.SEATS:
            path = native / 'state/pi' / seat
            path.mkdir(mode=0o775)
            path.chmod(0o775)
            (path / 'agent').mkdir(mode=0o775)
            (path / 'agent').chmod(0o775)
        self.packet = {'key': 'fixture-only-DONOT-LOG-credential', 'config': p.config(
            {'id': p.MODEL, 'api': 'openai-responses', 'name': 'fixture'},
            '!/usr/bin/cat /home/char0/.openrig/credentials/gpt-load.key')}
        self.access = patch.object(p.os, 'access', return_value=True)
        self.access.start()
        self.before_mask = os.umask(0o077)

    def tearDown(self):
        os.umask(self.before_mask)
        self.access.stop()
        self.temp.cleanup()

    def apply(self, packet=None):
        capture = io.StringIO()
        with contextlib.redirect_stdout(capture), contextlib.redirect_stderr(capture):
            result = p.remote_install(packet or self.packet, self.home)
        self.assertNotIn(self.packet['key'], capture.getvalue())
        self.assertNotIn(self.packet['key'], json.dumps(result))
        return result

    def keypath(self):
        return self.home / '.openrig/credentials/gpt-load.key'

    def modelpath(self, seat=None):
        return self.home / '.openrig/state/pi' / (seat or p.SEATS[0]) / 'agent/models.json'

    def test_success_exact_bytes_private_modes_metadata_only(self):
        result = self.apply()
        self.assertEqual(result['status'], 'installed')
        self.assertEqual(result['modelsCreatedCount'], 14)
        key = self.keypath()
        self.assertEqual(key.read_text(), self.packet['key'])
        self.assertEqual(key.stat().st_nlink, 1)
        self.assertEqual(stat.S_IMODE(key.stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(key.parent.stat().st_mode), 0o700)
        for seat in p.SEATS:
            models = self.modelpath(seat)
            self.assertEqual(stat.S_IMODE(models.stat().st_mode), 0o600)
            self.assertEqual(models.stat().st_nlink, 1)
            self.assertNotIn(self.packet['key'], models.read_text())
        receipt = self.home / '.openrig/backups/gpt-load-provider-v1/receipt.json'
        self.assertEqual(stat.S_IMODE(receipt.stat().st_mode), 0o600)
        self.assertNotIn(self.packet['key'], receipt.read_text())

    def test_existing_0755_config_root_preserved_with_0600_file(self):
        directory = self.home / 'public-config-root'
        directory.mkdir()
        directory.chmod(0o755)
        p.checked_config_dir(directory)
        p.publish_new(directory / 'models.json', b'{"public_provider_config":true}\n')
        self.assertEqual(stat.S_IMODE(directory.stat().st_mode), 0o755)
        self.assertEqual(stat.S_IMODE((directory / 'models.json').stat().st_mode), 0o600)

    def test_other_writable_config_root_refused(self):
        directory = self.home / 'unsafe-config-root'
        directory.mkdir()
        directory.chmod(0o775)
        with self.assertRaises(RuntimeError):
            p.checked_config_dir(directory)
        self.assertFalse((directory / 'models.json').exists())

    def test_existing_config_refuses_before_key_creation(self):
        self.modelpath(p.SEATS[-1]).write_text('{"preserved":true}')
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertFalse(self.keypath().exists())
        self.assertFalse(self.modelpath().exists())

    def test_symlink_config_refuses_without_touching_victim(self):
        victim = self.home / 'victim'
        victim.write_text('preserved')
        self.modelpath().symlink_to(victim)
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertEqual(victim.read_text(), 'preserved')
        self.assertFalse(self.keypath().exists())

    def test_existing_key_refuses(self):
        self.keypath().parent.mkdir(mode=0o700)
        self.keypath().write_text('preserved-other-key')
        self.keypath().chmod(0o600)
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertEqual(self.keypath().read_text(), 'preserved-other-key')
        self.assertFalse(self.modelpath().exists())

    def test_existing_receipt_directory_is_not_modified(self):
        receipt = self.home / '.openrig/backups/gpt-load-provider-v1'
        receipt.mkdir(mode=0o700)
        (receipt / 'sentinel').write_text('preserved')
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertEqual(sorted(x.name for x in receipt.iterdir()), ['sentinel'])
        self.assertFalse(self.keypath().exists())

    def test_private_ancestor_required(self):
        (self.home / '.openrig').chmod(0o775)
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertFalse(self.keypath().exists())

    def test_symlink_agent_directory_refused(self):
        directory = self.modelpath().parent
        directory.rmdir()
        replacement = self.home / 'substitute'
        replacement.mkdir()
        directory.symlink_to(replacement, target_is_directory=True)
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertFalse(self.keypath().exists())

    def test_wrong_owner_directory_refused(self):
        real = p.checked_dir
        def check(path, private=False):
            if path == self.modelpath().parent:
                raise RuntimeError('synthetic_owner_mismatch')
            return real(path, private)
        with patch.object(p, 'checked_dir', side_effect=check):
            self.assertEqual(self.apply()['status'], 'refused')
        self.assertFalse(self.keypath().exists())

    def test_credential_directory_must_be_private(self):
        self.keypath().parent.mkdir(mode=0o755)
        self.keypath().parent.chmod(0o755)
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertFalse(self.keypath().exists())

    def test_invalid_key_forms_never_create_files(self):
        for key in ['', 'space key', 'newline\n', '\x00', '\u00a3', 'a' * 16385]:
            packet = copy.deepcopy(self.packet)
            packet['key'] = key
            self.assertEqual(self.apply(packet)['status'], 'refused')
            self.assertFalse(self.keypath().exists())

    def test_unapproved_provider_endpoint_or_reader_refused(self):
        for field, value in [('baseUrl', 'https://other.invalid/v1'),
                             ('api', 'anthropic-messages'),
                             ('apiKey', '!cat /unapproved/path')]:
            packet = copy.deepcopy(self.packet)
            packet['config']['providers'][p.ALIAS][field] = value
            self.assertEqual(self.apply(packet)['status'], 'refused')
            self.assertFalse(self.keypath().exists())

    def test_extra_provider_refused(self):
        packet = copy.deepcopy(self.packet)
        packet['config']['providers']['unapproved'] = {}
        self.assertEqual(self.apply(packet)['status'], 'refused')
        self.assertFalse(self.keypath().exists())

    def test_model_change_refused(self):
        packet = copy.deepcopy(self.packet)
        packet['config']['providers'][p.ALIAS]['models'][0]['id'] = 'other-model'
        self.assertEqual(self.apply(packet)['status'], 'refused')
        self.assertFalse(self.keypath().exists())

    def test_atomic_publication_cannot_replace_existing_file(self):
        path = self.home / 'preserved'
        path.write_bytes(b'old')
        with self.assertRaises(FileExistsError):
            p.publish_new(path, b'new')
        self.assertEqual(path.read_bytes(), b'old')
        self.assertEqual(list(self.home.glob('.gpt-load-stage-*')), [])

    def test_partial_install_is_reported_and_has_no_lifecycle_side_effects(self):
        real = p.publish_new
        def fail(path, data):
            if path == self.modelpath(p.SEATS[1]):
                raise OSError('fixture partial failure, intentionally suppressed')
            return real(path, data)
        with patch.object(p, 'publish_new', side_effect=fail):
            result = self.apply()
        self.assertEqual(result['status'], 'partial')
        self.assertTrue(result['keyCreated'])
        self.assertEqual(result['modelsCreatedCount'], 1)
        self.assertFalse(result['lifecycleChanged'])
        receipt = self.home / '.openrig/backups/gpt-load-provider-v1/failure.json'
        self.assertNotIn(self.packet['key'], receipt.read_text())

    def test_verifier_reads_only_key_metadata_and_checks_pi_without_credential_output(self):
        self.assertEqual(self.apply()['status'], 'installed')
        real = Path.read_bytes
        def guarded_read(path):
            if path == self.keypath():
                raise AssertionError('Verifier must not read credential bytes')
            return real(path)
        response = type('Response', (), {'returncode': 0, 'stdout': json.dumps({'status': 'ready', 'provider': p.ALIAS}).encode()})()
        with patch.object(Path, 'read_bytes', guarded_read), patch.object(p.subprocess, 'run', return_value=response) as run:
            result = p.verify_stage(self.home, '/synthetic/pi')
        self.assertEqual(result['status'], 'verified')
        self.assertEqual(result['profiles'], 14)
        self.assertFalse(result['keyBytesReadByVerifier'])
        arguments = run.call_args.args[0]
        self.assertNotIn('--credentials', arguments)
        self.assertNotIn('--api-key', arguments)
        self.assertIn('--no-refresh', arguments)
        self.assertNotIn(self.packet['key'], json.dumps(run.call_args.kwargs, default=str))

    def test_verifier_refuses_bad_key_mode_without_pi_call(self):
        self.assertEqual(self.apply()['status'], 'installed')
        self.keypath().chmod(0o644)
        with patch.object(p.subprocess, 'run') as run, self.assertRaises(RuntimeError):
            p.verify_stage(self.home, '/synthetic/pi')
        run.assert_not_called()

    def test_verifier_refuses_profile_drift_before_pi_call(self):
        self.assertEqual(self.apply()['status'], 'installed')
        path = self.modelpath(p.SEATS[-1])
        path.write_bytes(path.read_bytes() + b' ')
        with patch.object(p.subprocess, 'run') as run, self.assertRaises(RuntimeError):
            p.verify_stage(self.home, '/synthetic/pi')
        run.assert_not_called()

    def test_repeat_apply_does_not_modify_original_receipt(self):
        self.assertEqual(self.apply()['status'], 'installed')
        receipt = self.home / '.openrig/backups/gpt-load-provider-v1/receipt.json'
        before = receipt.read_bytes()
        self.assertEqual(self.apply()['status'], 'refused')
        self.assertEqual(receipt.read_bytes(), before)
        self.assertFalse((receipt.parent / 'failure.json').exists())


if __name__ == '__main__':
    unittest.main()
