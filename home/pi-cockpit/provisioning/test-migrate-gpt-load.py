#!/usr/bin/env python3
"""Synthetic Native/session fixtures. No SSH, network, real keys or seat changes."""
import copy
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('migration', Path(__file__).with_name('migrate-gpt-load-remote.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
REAL_RUNTIME_SELECTION = m.runtime_selection
OLD_SNAPSHOT = '01M5XA24D8800KGVWH434P3ACB'
NEW_SNAPSHOT = '01M5XA24D8800KGVWH434P3ACC'


class Journal:
    def __init__(self, seat):
        self.data = {'seat': seat}
    def write(self, **fields):
        self.data.update(fields)


class Fixture(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.native = Path(self.tmp.name) / '.openrig'
        self.native.mkdir(mode=0o700)
        self.seat = m.SEATS[0]
        self.logical = 'architecture.collaborator'
        directory = self.native / 'state/pi' / self.seat
        (directory / 'sessions').mkdir(parents=True)
        self.file = directory / 'sessions/session.jsonl'
        self.sidepath = directory / 'runner-state.json'
        self.header = {'type': 'session', 'id': 'fixture-session-id', 'cwd': '/fixture-work'}
        self.entries = [self.header, {'type': 'model_change', 'provider': 'openai', 'modelId': m.MODEL},
                        {'type': 'message', 'message': {'role': 'assistant', 'stopReason': 'stop', 'content': []}}]
        self.file.write_text(''.join(json.dumps(x) + '\n' for x in self.entries))
        self.side = {'ready': True, 'launchId': 'original-launch-id',
                     'sessionFile': str(self.file), 'sessionId': self.header['id']}
        self.sidepath.write_text(json.dumps(self.side))
        self.patchroot = patch.object(m, 'NATIVE_HOME', self.native)
        self.patchroot.start()
        self.observation = {'panePid': 123, 'piPid': 456, 'processCount': 3,
                            'executables': ['bash', 'node', 'pi'], 'establishedTcp': 0}
        self.patchprocess = patch.object(m, 'process_observation', return_value=self.observation)
        self.patchprocess.start()
        self.patchsleep = patch.object(m.time, 'sleep')
        self.patchsleep.start()
        self.patchselection = patch.object(m, 'runtime_selection', return_value={
            'processModelArgumentVerified': True, 'exactSessionArgumentVerified': True,
            'resourceTrustArgumentVerified': True, 'credentialArgumentAbsent': True})
        self.selection = self.patchselection.start()
        test = self
        class Native:
            def __init__(self):
                self.events = []
                self.pinned = False
                self.fail_resume = False
                self.fresh = False
                self.drop_history = False
                self.permissions_changed = False
            def status(self, seat):
                return {'rig_id': m.RIG, 'runtime': 'pi', 'current_occupant': seat,
                        'session_status': 'running', 'startup_status': 'ready',
                        'logical_id': test.logical, 'launch_cwd': '/fixture-work',
                        'permissions': {'selectionState': 'inherit', 'desired': None,
                                        'effective': {'launchPosture': 'full_bypass' if self.permissions_changed else 'floor'},
                                        'lastLaunchArguments': {'value': 'no-approve'}}}
            def roster(self):
                return {seat: {'model': m.NEW if self.pinned and seat == test.seat else m.OLD,
                               'lifecycleState': 'running', 'agentActivity': {'state': 'unknown', 'stale': True}}
                        for seat in m.SEATS}
            def plan(self, logical, snapshot=None):
                return {'snapshotSelection': {'snapshotId': snapshot or OLD_SNAPSHOT}}
            def snapshot(self, snapshot):
                return {'id': snapshot, 'data': {
                    'nodes': [{'id': 'node1', 'logicalId': test.logical, 'runtime': 'pi',
                               'model': m.NEW if snapshot == NEW_SNAPSHOT else m.OLD}],
                    'activeOccupantsByNode': {'node1': {'kind': 'resolved', 'sessionId': 'native-session'}},
                    'sessions': [{'id': 'native-session', 'resumeType': 'pi_session_file',
                                  'resumeToken': str(test.file), 'restorePolicy': 'resume_if_possible'}]}}
            def set_model(self, seat):
                self.events.append('pin')
                self.pinned = True
            def capture_snapshot(self):
                self.events.append('snapshot')
                return NEW_SNAPSHOT
            def stop(self, seat):
                self.events.append('stop')
            def resume(self, logical, snapshot):
                self.events.append('resume')
                if self.fail_resume:
                    raise m.Refusal('synthetic_resume_failed')
                if self.drop_history:
                    test.file.write_text('')
                with test.file.open('a') as stream:
                    # Real Pi resume changes current model, not the historical
                    # model_change marker. A display-name record can be added.
                    stream.write(json.dumps({'type': 'session_info', 'name': 'fixture'}) + '\n')
                side = {**test.side, 'launchId': 'new-launch-id'}
                if self.fresh:
                    side['sessionId'] = 'different-session'
                test.sidepath.write_text(json.dumps(side))
        self.client = Native()

    def tearDown(self):
        self.patchselection.stop()
        self.patchsleep.stop()
        self.patchprocess.stop()
        self.patchroot.stop()
        self.tmp.cleanup()

    def test_exact_native_sequence_preserves_session_and_history(self):
        result = m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, ['pin', 'snapshot', 'stop', 'resume'])
        self.assertTrue(result['samePiConversation'])
        self.assertTrue(result['historyPrefixPreserved'])
        self.assertTrue(result['permissionsPreserved'])
        self.assertFalse(result['queueEdited'])
        self.assertEqual(result['syntheticGenerationRequests'], 0)
        self.assertTrue(result['processModelArgumentVerified'])
        self.assertFalse(result['recordedAssistantProviderObserved'])
        self.assertFalse(result['liveAssistantCallVerified'])
        self.assertEqual(m.history_metadata(self.file)['model'], ('openai', m.MODEL))

    def test_runtime_argv_comparison_emits_only_booleans_and_refuses_unsafe_flags(self):
        argv = ['/opt/pi/pi', '--mode', 'rpc', '--model', m.NEW,
                '--session', str(self.file), '--no-approve']
        class ProcPath:
            name = 'pi'
            def __truediv__(self, value):
                return self
            def resolve(self):
                return self
            def read_bytes(self):
                return b'\0'.join(x.encode() for x in argv) + b'\0'
        with patch.object(m, 'Path', return_value=ProcPath()):
            result = REAL_RUNTIME_SELECTION(self.seat, self.file, m.NEW, 'no-approve')
            self.assertTrue(all(value is True for value in result.values()))
            cases = [
                ['/opt/pi/pi', '--mode', 'rpc', '--model', m.OLD, '--session', str(self.file), '--no-approve'],
                argv + ['--model', m.OLD],
                argv + ['--api-key', 'fixture-not-real'],
                argv + ['--api-key=fixture-not-real'],
                argv[:-1] + ['--approve'],
                argv + ['--fork', '/fixture/unrelated'],
                ['/opt/pi/pi', '--mode', 'text', '--model', m.NEW, '--session', str(self.file), '--no-approve'],
                ['/opt/pi/pi', '--mode', 'rpc', '--model', m.NEW, '--session', '/fixture/unrelated', '--no-approve'],
            ]
            for case in cases:
                argv = case
                with self.assertRaises(m.Refusal):
                    REAL_RUNTIME_SELECTION(self.seat, self.file, m.NEW, 'no-approve')

    def test_wrong_process_model_halts_without_fresh_retry(self):
        self.selection.side_effect = m.Refusal('pi_model_argument_mismatch')
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, ['pin', 'snapshot', 'stop', 'resume'])

    def test_new_provider_assistant_response_is_reported_separately_from_selection(self):
        real = self.client.resume
        def resume(logical, snapshot):
            real(logical, snapshot)
            with self.file.open('a') as f:
                f.write(json.dumps({'type': 'message', 'message': {'role': 'assistant',
                    'provider': m.ALIAS, 'model': m.MODEL, 'api': 'openai-responses',
                    'stopReason': 'stop', 'content': [], 'usage': {'output': 8}}}) + '\n')
        self.client.resume = resume
        result = m.migrate(self.seat, self.client, Journal)
        self.assertTrue(result['recordedAssistantProviderObserved'])
        self.assertTrue(result['liveAssistantCallVerified'])
        self.assertEqual(m.history_metadata(self.file)['model'], ('openai', m.MODEL))

    def test_new_pin_is_not_mistaken_for_already_switched_runtime(self):
        self.client.pinned = True
        value = m.before_stop(self.client, self.seat, m.NEW, recorded_model=m.OLD)
        self.assertEqual(value['history']['model'], ('openai', m.MODEL))

    def test_outstanding_tool_call_halts_before_mutation(self):
        entry = {'type': 'message', 'message': {'role': 'assistant', 'stopReason': 'toolUse',
                 'content': [{'type': 'toolCall', 'id': 'pending-fixture-tool'}]}}
        with self.file.open('a') as f:
            f.write(json.dumps(entry) + '\n')
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_tool_subprocess_halts_before_mutation(self):
        self.observation['executables'].append('python3')
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_established_connection_halts_before_mutation(self):
        self.observation['establishedTcp'] = 1
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_ready_sidecar_with_wrong_session_id_halts(self):
        self.sidepath.write_text(json.dumps({**self.side, 'sessionId': 'wrong-id'}))
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_stale_hooks_need_positive_process_evidence(self):
        self.observation['executables'] = ['bash', 'node']
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_active_hook_blocks_even_without_tools(self):
        roster = self.client.roster()
        roster[self.seat]['agentActivity'] = {'state': 'working', 'stale': False}
        self.client.roster = lambda: roster
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_snapshot_cannot_silently_keep_old_provider(self):
        real = self.client.snapshot
        def stale(snapshot):
            value = real(snapshot)
            value['data']['nodes'][0]['model'] = m.OLD
            return value
        self.client.snapshot = stale
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, ['pin', 'snapshot'])

    def test_snapshot_without_exact_resume_policy_halts_before_pin(self):
        real = self.client.snapshot
        def wrong(snapshot):
            value = real(snapshot)
            value['data']['sessions'][0]['restorePolicy'] = 'relaunch_fresh'
            return value
        self.client.snapshot = wrong
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_ambiguous_snapshot_occupant_halts_before_pin(self):
        real = self.client.snapshot
        def ambiguous(snapshot):
            value = real(snapshot)
            value['data']['activeOccupantsByNode']['node1'] = {'kind': 'ambiguous', 'candidateIds': ['a', 'b']}
            return value
        self.client.snapshot = ambiguous
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_missing_snapshot_token_halts_before_pin(self):
        real = self.client.snapshot
        def missing(snapshot):
            value = real(snapshot)
            value['data']['sessions'][0]['resumeToken'] = None
            return value
        self.client.snapshot = missing
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, [])

    def test_resume_failure_is_not_retried_as_fresh(self):
        self.client.fail_resume = True
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, ['pin', 'snapshot', 'stop', 'resume'])

    def test_replaced_conversation_is_not_claimed_preserved(self):
        self.client.fresh = True
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)
        self.assertEqual(self.client.events, ['pin', 'snapshot', 'stop', 'resume'])

    def test_history_rewrite_is_not_claimed_preserved(self):
        self.client.drop_history = True
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)

    def test_permissions_drift_is_not_claimed_safe(self):
        real = self.client.resume
        def resume(logical, snapshot):
            result = real(logical, snapshot)
            self.client.permissions_changed = True
            return result
        self.client.resume = resume
        with self.assertRaises(m.Refusal):
            m.migrate(self.seat, self.client, Journal)

    def test_ps_roster_filters_by_name_and_verifies_immutable_rig_id(self):
        native = m.Native()
        entries = [{'canonicalSessionName': seat, 'rigId': m.RIG, 'runtime': 'pi'} for seat in m.SEATS]
        with patch.object(native, 'cli', return_value={'totalNodes': 14, 'truncated': False, 'entries': entries}) as cli:
            self.assertEqual(set(native.roster()), set(m.SEATS))
        args = cli.call_args.args[0]
        self.assertEqual(args[args.index('--rig') + 1], 'luhono')
        self.assertIn('rigId', args[-1])

    def test_ps_roster_rejects_same_names_on_other_rig(self):
        native = m.Native()
        entries = [{'canonicalSessionName': seat, 'rigId': 'wrong-rig-id', 'runtime': 'pi'} for seat in m.SEATS]
        with patch.object(native, 'cli', return_value={'totalNodes': 14, 'truncated': False, 'entries': entries}), self.assertRaises(m.Refusal):
            native.roster()

    def test_unknown_seat_halts_before_mutation(self):
        with self.assertRaises(m.Refusal):
            m.migrate('unapproved-seat@other-rig', self.client, Journal)
        self.assertEqual(self.client.events, [])


if __name__ == '__main__':
    unittest.main()
