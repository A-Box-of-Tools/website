"""What llms.txt leaves out of a description, and what it never may.

test_build.py holds the finished file to its size. These cases hold the
cutting to its manners, on sentences short enough to read, without a build.
"""

import unittest

from buildlib.catalogue import shorten


class Shorten(unittest.TestCase):
    def test_a_description_that_fits_is_left_alone(self):
        said = 'Trims a recording. Cuts land on the sample.'
        self.assertEqual(shorten(said, 200), said)

    def test_it_cuts_whole_sentences_from_the_end(self):
        self.assertEqual(shorten('One is here. Two is here. Three is here.', 30),
                         'One is here. Two is here.')

    def test_the_first_sentence_stays_however_long_it_is(self):
        self.assertEqual(shorten('A sentence longer than the limit. Another.', 10),
                         'A sentence longer than the limit.')

    def test_a_dot_inside_a_name_does_not_end_a_sentence(self):
        said = 'Opens a .dcm file or favicon.ico. More follows here.'
        self.assertEqual(shorten(said, 40), 'Opens a .dcm file or favicon.ico.')

    def test_a_bare_no_upload_sentence_goes_even_when_there_is_room(self):
        for bare in ('Nothing is uploaded.', 'No upload.',
                     'Runs in the browser; no upload.',
                     'Runs in your browser and nothing is uploaded.'):
            with self.subTest(sentence=bare):
                self.assertEqual(shorten(f'Trims a recording. {bare}', 200),
                                 'Trims a recording.')

    def test_a_no_upload_sentence_that_says_more_stays(self):
        said = 'Reads a code. Nothing is uploaded and no camera frame is recorded.'
        self.assertEqual(shorten(said, 200), said)

    def test_a_sentence_about_the_network_is_never_cut(self):
        self.assertEqual(
            shorten('Reads receipts. Rates are fetched from a server if asked. '
                    'Totals are added up.', 20),
            'Reads receipts. Rates are fetched from a server if asked.')


if __name__ == '__main__':
    unittest.main()
