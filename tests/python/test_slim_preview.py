"""A preview gives up only what it can still answer for, byte for byte."""
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('slim_preview',
    Path(__file__).resolve().parents[2] / 'scripts' / 'slim_preview.py')
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)


class SlimPreview(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.site = Path(tmp.name)

    def write(self, **folders):
        """Lays out pages; `__` in a name is a slash."""
        for name, modules in folders.items():
            page = self.site / name.replace('__', '/')
            (page / 'src').mkdir(parents=True)
            (page / 'index.html').write_bytes(name.encode())
            for file, body in modules.items():
                (page / 'src' / file).write_bytes(body)

    def files(self):
        return sorted(path.relative_to(self.site).as_posix()
                      for path in self.site.rglob('*') if path.is_file())

    def test_an_identical_folder_goes_and_its_address_is_answered_for(self):
        self.write(crop={'main.js': b'crop'}, de__zuschneiden={'main.js': b'crop'})
        self.assertEqual(preview.slim(self.site), 1)
        self.assertEqual(self.files(), ['_redirects', 'crop/index.html',
                                        'crop/src/main.js', 'de/zuschneiden/index.html'])
        self.assertEqual((self.site / '_redirects').read_bytes(),
                         b'/de/zuschneiden/src/* /crop/src/:splat 200\n')

    def test_a_folder_that_differs_at_all_is_left_alone(self):
        for case, modules in {'one file differs': {'main.js': b'other'},
                              'one file more': {'main.js': b'crop', 'more.js': b''}}.items():
            with self.subTest(case), tempfile.TemporaryDirectory() as tmp:
                self.site = Path(tmp)
                self.write(crop={'main.js': b'crop'}, de__zuschneiden=modules)
                before = self.files()
                self.assertEqual(preview.slim(self.site), 0)
                self.assertEqual(self.files(), before)

    def test_the_larger_folder_goes_first_when_rules_run_out(self):
        small, large = {'main.js': b'a'}, {'main.js': b'b', 'more.js': b'c'}
        self.write(crop=small, trim=large, de__crop=small, de__trim=large)
        self.assertEqual(preview.slim(self.site, rules=1), 2)
        self.assertTrue((self.site / 'de/crop/src/main.js').exists())
        self.assertFalse((self.site / 'de/trim/src').exists())


if __name__ == '__main__':
    unittest.main()
