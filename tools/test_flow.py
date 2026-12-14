"""Exercise the learner commands in a disposable checkout without starting services."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from catalog import ROOT, LEARNING_PATH, folders
import doctor


class FlowTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.bin = self.root / "bin"
        self.bin.mkdir()
        shutil.copytree(ROOT / "tools", self.root / "tools")
        for parent in [ROOT, ROOT / "labs", *folders().values()]:
            target = self.root / parent.relative_to(ROOT)
            target.mkdir(parents=True, exist_ok=True)
            shutil.copy(parent / "Makefile", target)

    def stub(self, name, body):
        path = self.bin / name
        path.write_text("#!/bin/sh\n" + body + "\n")
        path.chmod(0o755)

    def make(self, folder, *args, answer="", success=True):
        env = dict(os.environ, PATH=f"{self.bin}:{os.environ['PATH']}")
        for name in ("TEST", "MAKEFLAGS", "MAKELEVEL", "MAKEOVERRIDES"):
            env.pop(name, None)
        result = subprocess.run(["make", *args], cwd=folder, env=env, input=answer,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                timeout=15, text=True)
        self.assertEqual(result.returncode == 0, success, result.stdout)
        return result.stdout

    def lab(self, number):
        return self.root / "labs" / folders()[number].name

    def test_picker_from_each_directory(self):
        for editor in ("open", "code"):
            self.stub(editor, 'printf "%s\\n" "$@"')
        for folder in (self.root, self.root / "labs", *(self.lab(n) for n in folders())):
            menu = self.make(folder, "list")
            positions = [menu.index(lab.title) for lab in LEARNING_PATH if lab.number in folders()]
            self.assertEqual(positions, sorted(positions))
        for number in folders():
            for choice in (number, str(int(number))):
                out = self.make(self.lab(number), "start", answer=choice + "\n")
                self.assertEqual(out.splitlines()[-2:], [str(self.lab(number)), str(self.lab(number) / "README.md")])
        self.assertIn("Choose a number", self.make(self.root, "start", answer="invalid\n\n"))

    def test_only_full_verification_marks_a_lab(self):
        lab = self.lab("001")
        self.stub("node", "exit 1")
        self.make(lab, "verify", success=False)
        self.make(lab, "-i", "verify")
        self.stub("node", "exit 0")
        self.make(lab, "test")
        self.make(lab, "verify", "TEST=daily")
        self.assertFalse((self.root / ".iwy").exists())
        self.assertIn("Next: 004", self.make(lab, "verify"))
        self.make(lab, "verify")
        self.assertIn(f"1/{len(folders())} completed", self.make(self.root, "list"))
        self.assertIn("[x] 001", self.make(self.lab("004"), "list"))

    def test_summary_preserves_duplicate_check_ids(self):
        lab = self.lab("002")
        source = ROOT / "labs" / lab.name
        for folder in ("tests", "exercise"):
            shutil.copytree(source / folder, lab / folder)
        out = self.make(lab, "test", "TEST=lookup", success=False)
        self.assertIn("0/2 checks passed", out)
        self.assertIn("Retry: make test TEST=lookup", out)
        self.assertIn("hints/issue-02/hint-1.md", out)

    def test_finished_menu_and_unwritable_progress(self):
        self.stub("node", "exit 0")
        markers = self.root / ".iwy" / "completed"
        markers.mkdir(parents=True)
        for number in folders():
            (markers / number).touch()
        self.assertIn("All labs complete", self.make(self.root, "list"))
        self.assertNotIn("Suggested next", self.make(self.root, "list"))
        # A directory replaced by a regular file simulates a failed marker write.
        markers.rename(markers.with_name("archived"))
        markers.touch()
        self.assertIn("Could not save local progress", self.make(self.lab("001"), "verify"))

    def test_release_needs_http_verification(self):
        lab = self.lab("009")
        self.stub("docker", "exit 1")
        self.stub("node", 'test "$2" = search')
        self.make(lab, "verify", "TEST=search")
        self.stub("docker", "exit 0")
        self.stub("node", 'test "$1" != tests/http.mjs')
        self.make(lab, "verify", success=False)
        self.assertFalse((self.root / ".iwy").exists())
        self.stub("node", "exit 0")
        self.assertIn("Lab 009 completed", self.make(lab, "verify"))

    def test_old_runtime_stops_setup(self):
        self.stub("node", "echo v20.19.2")
        out = self.make(self.lab("002"), "setup", success=False)
        self.assertIn("20.19.2", out)
        self.assertIn("Node.js 22+", out)
        self.assertNotIn("node --check", out)

    def test_remote_docker_is_rejected_before_connecting(self):
        with patch.dict(os.environ, DOCKER_HOST="ssh://other", DOCKER_CONTEXT=""):
            with patch("doctor.shutil.which", return_value="docker"), patch("doctor.output") as run:
                with self.assertRaisesRegex(ValueError, "local Docker"):
                    doctor.check("docker", "004")
                run.assert_not_called()

    def test_compose_features(self):
        with patch("doctor.shutil.which", return_value="docker"):
            with patch("doctor.output", side_effect=["v2.24.1", "--wait  --wait-timeout int"]):
                self.assertIn("2.24.1", doctor.check("compose", "005"))
            with patch("doctor.output", side_effect=["v2.10.0", "--wait  "]):
                with self.assertRaisesRegex(ValueError, "--wait-timeout"):
                    doctor.check("compose", "009")


if __name__ == "__main__":
    unittest.main()
