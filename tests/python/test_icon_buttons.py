"""Buttons that show a drawing: every name resolves, in every language alike."""

import re
import unittest
from pathlib import Path

from buildlib import icons, site as sitelib

ROOT = Path(__file__).resolve().parents[2]


class IconButtonTests(unittest.TestCase):
    def test_a_name_is_found_in_markup_and_in_either_half_of_a_choice(self):
        found = icons.button_icons([
            '<button data-icon="copy">Copy</button>',
            "el.play.dataset.icon = playing ? 'pause' : 'play';",
            "say('trash');",
        ])
        self.assertEqual(found, {'copy', 'pause', 'play'})

    def test_a_rule_carries_the_drawing_and_nothing_that_ends_the_string(self):
        rule = icons.icon_rules(ROOT, {'copy'})
        self.assertTrue(rule.startswith('button[data-icon="copy"] { --icon: url("data:'))
        self.assertEqual(rule.count('"'), 4)
        self.assertNotIn('#', rule)

    def test_a_name_with_no_drawing_stops_the_build(self):
        with self.assertRaises(sitelib.ConfigError):
            icons.icon_rules(ROOT, {'no-such-drawing'})

    def test_every_language_draws_the_same_buttons(self):
        # A body is written out once per language, so an icon given to the
        # English one alone would leave six pages with the old button.
        name = re.compile(r'data-icon="([^"]*)"')
        for path in sorted(ROOT.glob('locales/*/tools/*.html')):
            english = ROOT / 'tools' / path.stem / 'body.html'
            with self.subTest(path=path.relative_to(ROOT).as_posix()):
                self.assertEqual(name.findall(path.read_text(encoding='utf-8')),
                                 name.findall(english.read_text(encoding='utf-8')))


if __name__ == '__main__':
    unittest.main()
