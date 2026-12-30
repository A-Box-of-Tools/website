"""
build.py.

Three things are checked here.

The small pieces first: `write`, which exists because a build that produced
CRLF on Windows and LF in CI would show every line of every file as changed on
alternate deploys; `blob_id`, which has to agree with Git exactly or `--check`
compares nothing; and `Emitter`, which decides what gets minified.

Then the build itself, run into a temporary directory. That is more than a unit
test, and it earns its place: it is the only thing that catches a template that
stopped rendering, a tool.toml that lost a key, or a page that quietly stopped
being written. It needs nothing installed - the plain build is pure Python.
"""

import html
import importlib.util
import json
import re
import tempfile
import unicodedata
import unittest
import xml.etree.ElementTree as ElementTree
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

import build as buildmod
import indexnow


ROOT = Path(__file__).resolve().parents[2]


def warm(tree):
    """Open every file under `tree` once, many at a time.

    On Windows the antivirus prices the FIRST open of a freshly written file
    at tens of milliseconds while its scan finishes. The build no longer
    reads back anything it writes, so the first reader of most of the tree is
    whichever test method gets there - thousands of opens, one at a time, and
    the class that took two minutes took six. Paying the scans here, all at
    once, turns that wait into seconds; anywhere without a scanner this is a
    moment of warm page cache.
    """
    files = [path for path in tree.rglob('*') if path.is_file()]
    with ThreadPoolExecutor(max_workers=32) as pool:
        for _ in pool.map(Path.read_bytes, files):
            pass


# The two whole builds this file reads, made once each and kept until the
# module is done with them. Three classes used to build for themselves - the
# readable site for BuildTheSite, the deployed one for BuildDeployed, and
# both again for BuildMinified to compare their file lists - five whole
# builds where two say everything, and on CI the three spare ones were about
# a minute of the job. Nothing that reads these writes into them; the one
# test that needs a build of its own, test_building_twice_gives_the_same_bytes,
# makes it, because a second copy is the thing it is checking.
_BUILDS = {}


def site_build(minify):
    """The readable (`minify=False`) or the deployed build, as the pair
    (out, written) that `buildmod.build` produced, built on first ask."""
    if minify not in _BUILDS:
        tmp = tempfile.TemporaryDirectory()
        unittest.addModuleCleanup(tmp.cleanup)
        out = Path(tmp.name) / ('deployed' if minify else 'dist')
        written = buildmod.build(out, clean=True, minify_output=minify)
        warm(out)
        _BUILDS[minify] = (out, written)
    return _BUILDS[minify]











class VersionedImports(unittest.TestCase):
    """sitelib.version_imports: every way a module names another, and the
    ways a string that looks like one is not."""

    def rewrite(self, text):
        return buildmod.sitelib.version_imports(text, 'abc123')

    def test_every_kind_of_relative_specifier_gets_the_version(self):
        cases = {
            "import { a } from './x.js';": "import { a } from './x.js?v=abc123';",
            'import b from "../y.js";': 'import b from "../y.js?v=abc123";',
            "import './side-effect.js';": "import './side-effect.js?v=abc123';",
            "export { c } from './shared/z.js';": "export { c } from './shared/z.js?v=abc123';",
            "const m = await import('./late.js');": "const m = await import('./late.js?v=abc123');",
            "import( './spaced.js' )": "import( './spaced.js?v=abc123' )",
            "new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })":
                "new Worker(new URL('./worker.js?v=abc123', import.meta.url), { type: 'module' })",
        }
        for source, expected in cases.items():
            with self.subTest(source=source):
                self.assertEqual(self.rewrite(source), expected)

    def test_what_is_not_a_relative_module_is_left_alone(self):
        untouched = [
            "import x from 'https://example.com/x.js';",
            "import y from 'package';",
            "import z from './already.js?v=0';",
            "const p = './not-an-import.js';",
            "fetch('./data.json')",
            "import.meta.url",
        ]
        for source in untouched:
            with self.subTest(source=source):
                self.assertEqual(self.rewrite(source), source)

    def test_the_rewrite_is_the_same_twice(self):
        once = self.rewrite("import { a } from './x.js';")
        self.assertEqual(self.rewrite(once), once)


class ToolLinkTargets(unittest.TestCase):
    """Workflow data attributes must not turn navigation into lost local work."""

    def test_workflow_target_is_not_an_authored_browsing_target(self):
        source = '<a href="../split-gif/" data-workflow-target="split-gif">Frames</a>'
        self.assertEqual(buildmod.open_links_elsewhere(source),
                         '<a href="../split-gif/" data-workflow-target="split-gif" '
                         'target="_blank" rel="noopener">Frames</a>')

    def test_quoted_attribute_text_cannot_impersonate_target_or_rel(self):
        source = '<a title=\'a > b target="_self" rel="private"\' href="../">Box</a>'
        self.assertEqual(buildmod.open_links_elsewhere(source),
                         source.replace('href="../">',
                                        'href="../" target="_blank" rel="noopener">'))

    def test_authored_rel_is_preserved_without_a_duplicate_attribute(self):
        for source, expected in [
            ('<a href="../" rel="nofollow">Box</a>',
             '<a href="../" rel="nofollow noopener" target="_blank">Box</a>'),
            ('<a href="../" rel="noopener noreferrer">Box</a>',
             '<a href="../" rel="noopener noreferrer" target="_blank">Box</a>'),
            ('<a href="../" data-rel="private">Box</a>',
             '<a href="../" data-rel="private" target="_blank" rel="noopener">Box</a>'),
        ]:
            with self.subTest(source=source):
                self.assertEqual(buildmod.open_links_elsewhere(source), expected)

    def test_real_targets_downloads_and_non_navigation_links_keep_their_behavior(self):
        for source in [
            '<a href="../" target = \'_self\'>Box</a>',
            '<a href="../" TARGET="named">Box</a>',
            '<a href="#main" data-workflow-target="split-gif">Main</a>',
            '<a href="result.png" download>Save</a>',
            '<a href="mailto:hello@example.com">Email</a>',
            '<a data-href="../">No destination</a>',
            '<nav class="lang-switch"><a href="../de/">Deutsch</a></nav>',
        ]:
            with self.subTest(source=source):
                self.assertEqual(buildmod.open_links_elsewhere(source), source)

    def test_rewriting_workflow_links_twice_does_not_duplicate_attributes(self):
        once = buildmod.open_links_elsewhere(
            '<a href="../split-gif/" data-workflow-target="split-gif">Frames</a>')
        self.assertEqual(buildmod.open_links_elsewhere(once), once)


class GuideGroups(unittest.TestCase):
    """Every way a guide could be written and then linked to from nowhere.

    The same three refusals the hub already makes about tools and categories,
    and they matter more here: a tool that vanished from the hub would be
    noticed the first time somebody looked at the front page, whereas a guide
    that fell out of the index is only ever missed by the reader who never
    found it.
    """

    SITE = {'guides': {'slug': 'guides', 'groups': [
        {'id': 'g', 'name': 'G', 'note': 'n', 'order': ['a', 'b']}]}}

    def guide(self, name, group='g'):
        return {'slug': f'guides/{name}', 'group': group, 'tool': ''}

    def test_the_order_in_the_config_is_the_order_on_the_page(self):
        guides = [self.guide('b'), self.guide('a')]
        groups = buildmod.guide_groups(self.SITE, guides)
        self.assertEqual([g['slug'] for g in groups[0]['guides']],
                         ['guides/a', 'guides/b'])

    def test_a_guide_no_group_lists_is_refused(self):
        guides = [self.guide('a'), self.guide('b'), self.guide('c')]
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            buildmod.guide_groups(self.SITE, guides)
        self.assertIn('c', str(caught.exception))

    def test_a_group_naming_a_guide_that_does_not_exist_is_refused(self):
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            buildmod.guide_groups(self.SITE, [self.guide('a')])
        self.assertIn('b', str(caught.exception))

    def test_the_two_halves_have_to_agree_on_the_group(self):
        guides = [self.guide('a'), self.guide('b', group='elsewhere')]
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            buildmod.guide_groups(self.SITE, guides)
        self.assertIn('elsewhere', str(caught.exception))


class GuidesAndTools(unittest.TestCase):
    """One line in a guide's page.toml makes both halves of the link."""

    def test_a_guide_is_found_by_the_slug_of_its_tool(self):
        guide = {'slug': 'guides/a', 'tool': 'widget'}
        owned = buildmod.tie_guides_to_tools([guide], {'widget': {}})
        self.assertIs(owned['widget'], guide)

    def test_a_guide_about_no_tool_claims_none(self):
        guide = {'slug': 'guides/a', 'tool': ''}
        self.assertEqual(buildmod.tie_guides_to_tools([guide], {'widget': {}}), {})

    def test_a_tool_that_does_not_exist_is_refused(self):
        guide = {'slug': 'guides/a', 'tool': 'gadget'}
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            buildmod.tie_guides_to_tools([guide], {'widget': {}})
        self.assertIn('gadget', str(caught.exception))

    def test_two_guides_cannot_claim_one_tool(self):
        # A tool page links to one guide, so the second would be written and
        # never linked.
        guides = [{'slug': 'guides/a', 'tool': 'widget'},
                  {'slug': 'guides/b', 'tool': 'widget'}]
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            buildmod.tie_guides_to_tools(guides, {'widget': {}})
        self.assertIn('guides/b', str(caught.exception))


class RelatedTools(unittest.TestCase):
    """The ring of links out of every tool page.

    The properties worth pinning down are the ones that make it a link graph
    rather than a decoration: nothing points at itself, nothing points at the
    same tool twice, and nothing is left with no way in.
    """

    @staticmethod
    def tools(*pairs):
        return [{'slug': slug, 'category': category} for slug, category in pairs]

    def test_siblings_come_first(self):
        ordered = self.tools(('a', 'x'), ('b', 'x'), ('c', 'y'), ('d', 'x'))
        related = buildmod.related_tools(ordered, count=2)
        self.assertEqual([t['slug'] for t in related['a']], ['b', 'd'])

    def test_a_tool_never_links_to_itself(self):
        ordered = self.tools(('a', 'x'), ('b', 'x'), ('c', 'x'))
        for slug, others in buildmod.related_tools(ordered).items():
            self.assertNotIn(slug, [t['slug'] for t in others])

    def test_a_lone_tool_in_its_category_still_gets_links(self):
        # No shipped category holds one tool at the moment, but one that has
        # just been added does until its second tool arrives, and a strict
        # reading of "same category" would leave that page the dead end this
        # exists to remove.
        ordered = self.tools(('a', 'x'), ('b', 'x'), ('lonely', 'z'))
        related = buildmod.related_tools(ordered, count=2)
        self.assertEqual([t['slug'] for t in related['lonely']], ['a', 'b'])

    def test_the_ring_wraps(self):
        # The last tool in the order reads round to the first rather than
        # running out.
        ordered = self.tools(('a', 'x'), ('b', 'x'), ('c', 'x'))
        related = buildmod.related_tools(ordered, count=2)
        self.assertEqual([t['slug'] for t in related['c']], ['a', 'b'])

    def test_fewer_tools_than_asked_for_is_not_padded(self):
        ordered = self.tools(('a', 'x'), ('b', 'x'))
        self.assertEqual(len(buildmod.related_tools(ordered, count=4)['a']), 1)

    def test_one_tool_on_its_own_gets_nothing(self):
        self.assertEqual(buildmod.related_tools(self.tools(('a', 'x'))), {'a': []})

    def test_no_tool_is_listed_twice_on_one_page(self):
        ordered = self.tools(*[(chr(97 + n), 'x' if n % 2 else 'y')
                               for n in range(9)])
        for slug, others in buildmod.related_tools(ordered).items():
            names = [t['slug'] for t in others]
            self.assertEqual(len(names), len(set(names)), slug)

    def test_every_real_tool_has_a_way_in(self):
        # The half of this that is about search engines rather than readers: a
        # tool nothing links to is a tool a crawler reaches only from the hub.
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        ordered = [{'slug': slug, 'category': category['id']}
                   for category in site['hub']['categories']
                   for slug in category['order']]
        related = buildmod.related_tools(ordered)
        linked = {t['slug'] for others in related.values() for t in others}
        self.assertEqual({t['slug'] for t in ordered} - linked, set())


class DownloadHooks(unittest.TestCase):
    """Every save button a locale copy could have dropped the hook from.

    shared/feedback.js finds a download by the click, and it recognises three
    shapes in the markup: an <a download>, a button whose id starts with
    "download", and anything carrying data-download. The first two are
    structure, and a translator has no reason to touch either. The third is an
    attribute on a button whose visible words ARE translated - and a tool's
    body.html is copied whole into locales/<lang>/tools/<slug>.html, so a
    translation is a chance to lose it.

    Losing it is silent: the tool still works, the button still saves the file,
    and that one language simply stops being asked the question. This is the
    only thing that would notice.
    """

    def counts(self, text):
        return len(re.findall(r'data-download', text))

    def test_every_locale_copy_keeps_the_hook(self):
        for source in sorted(ROOT.glob('tools/*/body.html')):
            slug = source.parent.name
            wanted = self.counts(source.read_text(encoding='utf-8'))
            for copy in sorted(ROOT.glob(f'locales/*/tools/{slug}.html')):
                with self.subTest(tool=slug, lang=copy.parent.parent.name):
                    self.assertEqual(
                        self.counts(copy.read_text(encoding='utf-8')), wanted,
                        f'{copy.relative_to(ROOT)} has a different number of '
                        'data-download attributes than the English body it is a '
                        'translation of')

    def test_the_tool_that_needs_one_has_one(self):
        """exif-editor saves through a button named nothing like "download".

        Named here rather than inferred, because the rule this is protecting is
        not "some tool has the attribute" - it is that a save button which does
        not announce itself in one of the other two ways has to opt in, and
        exif-editor is the one that does not.
        """
        body = (ROOT / 'tools' / 'exif-editor' / 'body.html').read_text(encoding='utf-8')
        self.assertIn('id="save-edits"', body)
        self.assertRegex(body, r'id="save-edits"[^>]*data-download')


class BootNotice(unittest.TestCase):
    """The notice about a page whose code never started, and when it shows.

    It has to be in the markup from the start, because the code that would add
    it is the code that did not run - so every page carried a red error at
    first paint and removed it a tenth of a second later, when main.js got
    there. A visitor reported that as a bug, and from the outside it is
    indistinguishable from a page that broke and recovered.

    What stops it is a delay in shared/css/tool-frame.css: the notice is
    collapsed when the page paints, and an animation with a delay and no
    duration reveals it, so it arrives only on a page that really is not
    coming. Both halves are checked here because either alone is wrong - the
    markup without the CSS is the flash again, and the CSS without a notice to
    reveal is nothing at all.
    """

    def setUp(self):
        self.template = (ROOT / 'templates' / 'tool.html').read_text(encoding='utf-8')
        self.css = (ROOT / 'shared' / 'css' / 'tool-frame.css').read_text(encoding='utf-8')
        found = re.search(r'#boot-warning\s*\{([^}]*)\}', self.css)
        self.assertIsNotNone(found, 'shared/css/tool-frame.css: no #boot-warning rule')
        self.rule = found.group(1)

    def test_the_notice_is_in_the_page_the_build_writes(self):
        self.assertIn('id="boot-warning"', self.template)

    def test_it_is_collapsed_when_the_page_paints(self):
        self.assertRegex(self.rule, r'max-height:\s*0',
                         'the notice is on screen at first paint again')

    def test_a_delay_and_not_a_duration_is_what_reveals_it(self):
        """Nothing moves: the reveal is a jump, some seconds in.

        Read out of the shorthand rather than compared to it whole, so that
        changing how long the page is given is not a test failure. Removing the
        wait is, because a page that is merely slow is not a page that failed.
        """
        animation = re.search(r'animation:\s*([^;]+);', self.rule)
        self.assertIsNotNone(animation, 'nothing reveals the notice')
        name, *rest = animation.group(1).split()
        times = [word for word in rest if re.fullmatch(r'[\d.]+m?s', word)]
        self.assertEqual(len(times), 2, f'expected a duration and a delay, got {rest}')
        duration, delay = times
        self.assertEqual(float(duration.rstrip('ms')), 0,
                         'the reveal is a jump, not a fade')
        self.assertGreater(float(delay.rstrip('s')), 1, 'a page is accused too soon')
        self.assertIn('forwards', rest, 'the notice would take itself away again')
        self.assertRegex(self.css, r'@keyframes\s+' + re.escape(name) + r'\s*\{',
                         f'{name} is named but never written')

    def test_what_it_collapses_is_what_the_reveal_puts_back(self):
        """A property zeroed and never restored is a notice nobody can read."""
        name = re.search(r'animation:\s*(\S+)', self.rule).group(1)
        frames = self.css.split('@keyframes ' + name, 1)[1].split('\n}')[0]
        for prop in dict(re.findall(r'([a-z-]+):\s*([^;]+);', self.rule)):
            if prop == 'animation':
                continue
            with self.subTest(property=prop):
                self.assertIn(f'{prop}:', frames,
                              f'{prop} is collapsed and never restored')


class BuildTheSite(unittest.TestCase):
    """A whole plain build, into a temporary directory.

    Slower than the rest of this file and worth it: everything above tests one
    piece, and this is the only thing that would notice a page that stopped
    being written at all.
    """

    @classmethod
    def setUpClass(cls):
        cls.out, cls.written = site_build(minify=False)

        # Which languages are built but not yet advertised. Read off the locale
        # files rather than written down here, so adding a language - or
        # finishing one - does not also mean remembering to edit a test.
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        cls.site = site
        # Finished languages the site deliberately does not offer. Read off the
        # config rather than listed here, for the same reason as `unfinished`
        # below: taking a language off that list should not also mean
        # remembering to edit a test.
        cls.unadvertised = set(site.get('unadvertised_languages', []))
        cls.locales = buildmod.i18n.load_locales(ROOT / 'locales', site)
        cls.unfinished = [locale['lang'] for locale in cls.locales
                          if not locale['is_base'] and not locale['complete']]

        # And which individual PAGES are advertised, which is no longer the same
        # question. A published language still holds back the pages it has not
        # translated, so the sitemap is a set of pages rather than a set of
        # languages. Worked out the way the build works it out, from the same
        # survey, so the test cannot drift from the rule it is checking.
        tools = [buildmod.sitelib.load_tool(path, site)
                 for path in sorted((ROOT / 'tools').glob('*/tool.toml'))]
        prose = [buildmod.sitelib.load_page(path, site, ROOT / 'pages')
                 for path in sorted((ROOT / 'pages').glob('**/page.toml'))]
        planned = buildmod.sitelib.load_toml(ROOT / 'config' / 'planned.toml')
        buildmod.i18n.survey(cls.locales, tools, prose, planned, site)

        # No roadmap. It is built, linked from every footer and readable, and
        # it is deliberately the one page kept out of the index - see
        # test_the_roadmap_is_kept_out_of_the_sitemap below, and the comments
        # the two halves of that decision carry in templates/roadmap.html and
        # buildlib/catalogue.py.
        slugs = ([''] + [tool['slug'] for tool in tools]
                 + [page['slug'] for page in prose]
                 + [site['guides']['slug']])
        cls.roadmap_pages = {
            buildmod.i18n.locale_path(locale, site['roadmap']['slug']).strip('/')
            for locale in cls.locales
        }
        cls.advertised = {
            buildmod.i18n.locale_path(locale, slug).strip('/')
            for locale in cls.locales for slug in slugs
            if buildmod.i18n.translated(locale, slug)
        }
        # And the pages a tool's rules have to themselves, which are advertised
        # exactly where their tool is: the tool's localized folder, then the
        # rule's id. See buildlib/landing.py.
        for tool in tools:
            if not buildmod.landing.wanted(tool):
                continue
            cls.advertised |= {
                buildmod.i18n.locale_path(locale, tool['slug'], f'{rule["id"]}/').strip('/')
                for locale in cls.locales
                if buildmod.i18n.translated(locale, tool['slug'])
                for rule in buildmod.landing.load(tool)
            }

    def unpublished(self, name):
        """Whether a written page is one the site does not advertise.

        Three reasons a page is not advertised, and all of them end up here:
        its language has not finished the frame, its language has finished the
        frame and not this page, or it is the roadmap, which is the one page
        that is finished, linked and deliberately not indexed.
        """
        if any(name.startswith(f'{lang}/') for lang in self.unfinished):
            return True
        return name[:-len('index.html')].strip('/') not in self.advertised

    def a_tool(self):
        return sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]

    def tool_pages(self):
        """The written pages that are tools, in every language.

        By address rather than by name: `de/video-zuschneiden` is a tool page
        and `de/anleitungen/...` is not. The folders on disk are the only list
        of tools there is and the localized slugs are worked out the way the
        build worked them out, so this cannot drift from what was built.
        """
        slugs = [path.parent.name for path in ROOT.glob('tools/*/tool.toml')]
        folders = {buildmod.i18n.locale_path(locale, slug).strip('/')
                   for locale in self.locales for slug in slugs}
        found = [name for name in self.written
                 if name[:-len('index.html')].strip('/') in folders]
        self.assertTrue(found)
        return found

    def hub_pages(self):
        """The front page of every language: '' and 'de/' and the rest."""
        found = [f'{locale["prefix"]}index.html' for locale in self.locales]
        self.assertTrue(all(name in self.written for name in found))
        return found

    def test_indexnow_can_fingerprint_every_page_it_would_announce(self):
        """indexnow.py compares the bytes inside <main> to decide which pages a
        deploy announces. A page in the sitemap with no <main> would raise on
        every deploy, and one with two would compare whichever the regex
        reached first - both silent, and neither visible in the rendered page.
        So the real build is handed to the real reader here.

        The set is the sitemap's, not everything written: a redirect stub is a
        bare meta-refresh with no frame and no <main>, and it is deliberately
        noindex and out of the sitemap, so it is not a page anybody announces.
        """
        urls = indexnow.read_sitemap(self.out / 'sitemap.xml')
        # Raises on a page with no <main>, and on a URL the tree does not
        # hold. Both are the failures worth catching here; that two pages
        # could share a digest is not one of them, because a locale falling
        # back to English is entitled to serve the same words twice.
        digests = indexnow.hashes(self.out, self.out / 'sitemap.xml')
        self.assertEqual(sorted(digests), sorted(urls))
        self.assertTrue(digests)

    def test_the_edge_redirects_are_the_stubs_the_build_wrote(self):
        """cloudflare/redirects.py works out, from the configuration alone,
        which old addresses have a stub and where each one points - the same
        question build_locale answers while writing them. Two answers to one
        question drift, and this one would drift silently in the expensive
        direction: a rule at an address that is still a tool's real page
        redirects that page away, and nothing in any build would say so. So
        every address a rule names must be a stub on disk, whose canonical is
        the rule's target.
        """
        spec = importlib.util.spec_from_file_location(
            'cloudflare_redirects', ROOT / 'cloudflare' / 'redirects.py')
        generator = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(generator)
        payload, _ = generator.current()
        self.assertTrue(payload['rules'])

        for rule in payload['rules']:
            target = rule['action_parameters']['from_value']['target_url']['value']
            sources = re.findall(r'"(/[^"]*/)"', rule['expression'])
            self.assertTrue(sources, rule['expression'])
            for source in sources:
                with self.subTest(address=source):
                    stub = self.out / source.strip('/') / 'index.html'
                    self.assertTrue(stub.is_file(), f'{source} is not on disk')
                    text = stub.read_text(encoding='utf-8')
                    self.assertIn('http-equiv="refresh"', text,
                                  f'{source} is a real page, not a stub')
                    self.assertIn(f'<link rel="canonical" href="{target}">', text)

    # -- the page each rule has to itself ----------------------------------
    #
    # buildlib/landing.py writes /id-photo/us-passport/ and forty-eight like
    # it, in every language the tool is published in. tests/python/
    # test_landing.py holds what is on them; what is held here is where they
    # are, and that the ways in and out of them lead somewhere.

    def rule_pages(self):
        entries = json.loads((ROOT / 'tools' / 'id-photo' / 'landing' / 'pages.json')
                             .read_text(encoding='utf-8'))['pages']
        self.assertTrue(entries)
        return [entry['id'] for entry in entries]

    def test_a_rule_page_is_published_wherever_its_tool_is(self):
        """In the sitemap, at the tool's own localized address plus the rule's
        id, for every language that has translated the tool - and written for
        the rest, because a page held back is still a page."""
        sitemap = (self.out / 'sitemap.xml').read_text(encoding='utf-8')
        for locale in self.locales:
            folder = buildmod.i18n.locale_path(locale, 'id-photo')
            for rule in self.rule_pages():
                address = f'{folder}{rule}/'
                with self.subTest(page=address):
                    self.assertIn(f'{address.lstrip("/")}index.html', self.written)
                    listed = f'<loc>{self.site["domain"].rstrip("/")}{address}</loc>' in sitemap
                    self.assertEqual(
                        listed, buildmod.i18n.translated(locale, 'id-photo'))

    def test_a_rule_page_opens_the_tool_with_its_rule_chosen(self):
        """The button is the page's whole reason to sit beside a tool, and the
        fragment is what src/specs.js reads: the rule's own id."""
        for rule in self.rule_pages():
            with self.subTest(rule=rule):
                page = (self.out / 'id-photo' / rule / 'index.html').read_text(encoding='utf-8')
                self.assertIn(f'href="../#{rule}"', page)
                self.assertIn(f'<link rel="canonical" href="{self.site["domain"]}id-photo/{rule}/">',
                              page)

    def test_the_tool_lists_every_rule_page_and_no_other_tool_lists_any(self):
        """A page nothing links to is a page nothing finds, so the tool's own
        page carries the list - and it is the tool's, so nobody else's does."""
        page = (self.out / 'id-photo' / 'index.html').read_text(encoding='utf-8')
        for rule in self.rule_pages():
            self.assertIn(f'href="{rule}/"', page)
        other = (self.out / 'compress-image' / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('class="tool-rules"', other)

    def test_a_rule_pages_languages_name_each_other(self):
        """The hreflang set on a rule page is the tool's set with the rule's id
        on the end of each address - localized folder, unlocalized id - and it
        is the same set on every page in it, which is what reciprocal means."""
        published = buildmod.i18n.published(self.locales, 'id-photo')
        self.assertGreater(len(published), 1)
        wanted = sorted(
            f'hreflang="{locale["hreflang"]}" '
            f'href="{buildmod.i18n.locale_url(locale, "id-photo", self.site, "de-passport/")}"'
            for locale in published)
        for locale in published:
            folder = buildmod.i18n.locale_path(locale, 'id-photo', 'de-passport/').lstrip('/')
            page = (self.out / folder / 'index.html').read_text(encoding='utf-8')
            found = sorted(re.findall(r'hreflang="(?!x-default)[^"]+" href="[^"]+"', page))
            with self.subTest(lang=locale['lang']):
                self.assertEqual(found, wanted)

    def test_it_reports_what_it_wrote(self):
        self.assertIn('index.html', self.written)
        self.assertIn('sitemap.xml', self.written)

    def test_every_reported_page_is_on_disk(self):
        for name in self.written:
            with self.subTest(page=name):
                self.assertTrue((self.out / name).is_file(), name)

    def test_every_tool_in_the_repository_got_a_page(self):
        slugs = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))
        self.assertTrue(slugs)
        for slug in slugs:
            with self.subTest(tool=slug):
                self.assertIn(f'{slug}/index.html', self.written)

    def test_only_a_page_that_offers_a_tool_carries_the_trial_token(self):
        """Chrome shows WebMCP to a page with the token, and to no other. A page
        that offers a tool without it offers nothing, and nobody is told."""
        token = self.site['agents']['webmcp_trial_token']
        self.assertTrue(token)
        tag = f'<meta http-equiv="origin-trial" content="{token}">'
        offering = {path.parent.name for path in ROOT.glob('tools/*/tool.toml')
                    if 'agent-tools' in buildmod.sitelib.load_toml(path).get('js_parts', [])}
        self.assertTrue(offering)
        expected = len(self.locales) * (len(offering) + 1)
        pages = {'index.html': '/hub-filter.js',
                 **{f'{slug}/index.html': 'src/main.js' for slug in offering}}
        for name, script in pages.items():
            with self.subTest(page=name):
                page = (self.out / name).read_text(encoding='utf-8')
                self.assertIn(tag, page)
                self.assertLess(page.index(tag), page.index(f'src="{script}'))
        self.assertEqual(expected, sum(
            'http-equiv="origin-trial"' in path.read_text(encoding='utf-8')
            for path in self.out.rglob('*.html')))

    def test_a_tool_page_is_complete(self):
        slug = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]
        for name in ('index.html', 'styles.css', 'analytics.js', 'sw.js',
                     'manifest.json', 'src/main.js'):
            with self.subTest(file=name):
                self.assertTrue((self.out / slug / name).is_file(), name)

    def test_pairing_versions_identify_the_shipped_code_across_languages(self):
        for slug in ('remote-camera', 'share-text'):
            versions = set()
            for locale in self.locales:
                folder = buildmod.i18n.locale_path(locale, slug).lstrip('/')
                page = (self.out / folder / 'index.html').read_text(encoding='utf-8')
                with self.subTest(tool=slug, lang=locale['lang']):
                    stamp = re.search(r'data-pairing-version="([0-9a-f]{10})"', page)
                    asset = re.search(r'src="src/main\.js\?v=([0-9a-f]{10})"', page)
                    self.assertIsNotNone(stamp)
                    self.assertIsNotNone(asset)
                    self.assertEqual(stamp.group(1), asset.group(1))
                    self.assertIn(f'<code id="tool-version" dir="ltr">{stamp.group(1)}</code>', page)
                    versions.add(stamp.group(1))
            self.assertEqual(len(versions), 1)
        ordinary = (self.out / 'compress-image' / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('data-pairing-version', ordinary)

    # -- installing a page as an app --------------------------------------
    #
    # Four things have to agree for the browser to offer it, and every one of
    # them fails silently: the page links the manifest, the policy allows the
    # file to be fetched, the manifest names icons, and the icons are there. A
    # page with any one of them missing looks and works exactly like one with
    # all four, and the only visible difference is an install button that never
    # appears - which nothing in a build log or a link check would catch.

    def test_every_installable_page_links_a_manifest_and_may_fetch_it(self):
        for name in self.tool_pages() + self.hub_pages():
            with self.subTest(page=name):
                page = (self.out / name).read_text(encoding='utf-8')
                self.assertIn('<link rel="manifest" href="manifest.json">', page)
                # manifest-src falls back to default-src, which is 'none'.
                self.assertIn("manifest-src 'self'", page)

    # -- a bold lead-in and the text after it ------------------------------
    #
    # A privacy point, a how-to step, a folded note, a live-check row and the
    # discovery line each open with a bold lead-in. Joined wrongly the page
    # reads "browser.This tool" in English, or has a hole after 。 in Chinese,
    # and neither shows in a diff of the source or fails anything else. Both
    # were live: ninety-three English bodies and nearly every French one had
    # been written without the space the template used to leave to them.

    LEAD_INS = (
        ('privacy', re.compile(r'<section id="privacy-panel".*?</ul>', re.S),
         re.compile(r'<li><strong>((?:(?!</strong>).)*)</strong>(\s*)', re.S)),
        ('how-to', re.compile(r'<ol class="how-to">.*?</ol>', re.S),
         re.compile(r'<li>\s*<strong>((?:(?!</strong>).)*)</strong>(\s*)', re.S)),
        ('live check', re.compile(r'<p class="live-row">.*?</p>', re.S),
         re.compile(r'<strong>((?:(?!</strong>).)*)</strong>(\s*)<span id=', re.S)),
        ('fold', re.compile(r'<details class="card-note">.*?</details>', re.S),
         re.compile(r'<p class="(?:fold|field)-note"[^>]*><strong>((?:(?!</strong>).)*)'
                    r'</strong>(\s*)', re.S)),
        ('discovery', re.compile(r'<div class="paired-group-current">.*?</div>', re.S),
         re.compile(r'<span>([^<]*?)(\s*)<strong data-group-current>')),
    )

    def test_a_bold_lead_in_is_joined_the_way_its_own_words_are_written(self):
        """One space after a lead-in in a spaced script and none after Chinese
        or Japanese, read off each lead-in rather than off the page: a page
        whose translation is behind carries English entries among its own.
        This states the rule in i18n.space_after again rather than calling it,
        so that a template which stops using it is caught."""
        tags = re.compile(r'<[^>]+>')
        found, wrong = dict.fromkeys(kind for kind, _, _ in self.LEAD_INS), []
        for name in self.tool_pages():
            page = (self.out / name).read_text(encoding='utf-8')
            for kind, region, join in self.LEAD_INS:
                for part in region.findall(page):
                    for lead, space in join.findall(part):
                        found[kind] = True
                        last = html.unescape(tags.sub('', lead)).rstrip()[-1:]
                        wide = bool(last) and unicodedata.east_asian_width(last) in ('W', 'F')
                        if space != ('' if wide else ' '):
                            wrong.append(f'{name} {kind}: {lead[-30:]!r} then {space!r}')
        self.assertEqual([kind for kind, seen in found.items() if not seen], [],
                         'a kind of lead-in was not found on any page, so the '
                         'pattern for it no longer matches what the build writes')
        self.assertEqual(wrong, [], f'{len(wrong)} joined wrongly')

    # -- the page as Markdown -------------------------------------------------
    #
    # Every tool page and every prose page is written twice, index.html and
    # index.md beside it, and the page carries the twin's text for the copy
    # button. Three ways for that to be wrong that nothing else would catch:
    # a twin missing where the page links one, a twin where nothing links it,
    # and a page whose embedded copy has drifted from the file - which is the
    # one a visitor would notice last, after pasting it somewhere.

    def index_pages(self):
        """The hub, the guides index and the roadmap, in every language: the
        pages that list other pages and have no embedded copy control."""
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        return ({buildmod.i18n.locale_path(locale, site['guides']['slug']).strip('/')
                 for locale in self.locales}
                | {name.strip('/') for name in self.roadmap_pages}
                | {locale['prefix'].strip('/') for locale in self.locales})

    def test_pages_advertise_their_markdown_twins_and_embed_them_for_copying(self):
        import html as htmllib
        indexes = self.index_pages()
        hubs = {locale['prefix'].strip('/') for locale in self.locales}
        for name in self.written:
            if not name.endswith('index.html'):
                continue
            folder = name[:-len('index.html')]
            copied = folder.strip('/') not in indexes
            expected = copied or folder.strip('/') in hubs
            page = (self.out / name).read_text(encoding='utf-8')
            twin = self.out / folder / 'index.md'
            with self.subTest(page=folder or '/'):
                self.assertEqual(twin.is_file(), expected)
                self.assertEqual('type="text/markdown" href="index.md"' in page, expected)
                self.assertEqual('class="page-md-copy"' in page, copied)
                if not copied:
                    continue
                block = re.search(
                    r'<pre\b(?=[^>]*\bid="page-markdown")(?=[^>]*\bhidden)[^>]*>(.*?)</pre>',
                    page, re.S)
                self.assertIsNotNone(block, 'no embedded twin')
                self.assertEqual(htmllib.unescape(block.group(1)),
                                 twin.read_text(encoding='utf-8'))

    def test_each_hub_twin_lists_exactly_its_localized_cards_in_order(self):
        from urllib.parse import urljoin
        for locale in self.locales:
            folder = self.out / locale['prefix']
            page = (folder / 'index.html').read_text(encoding='utf-8')
            twin = (folder / 'index.md').read_text(encoding='utf-8')
            home = buildmod.i18n.locale_url(locale, '', self.site)
            cards = re.findall(r'<a class="tool-card" href="([^"]+)"', page)
            linked = re.findall(r'^- \[[^\n]+\]\((https://[^)]+)\):', twin, re.M)
            with self.subTest(language=locale['lang']):
                self.assertTrue(cards)
                self.assertEqual(linked, [urljoin(home, card) for card in cards])
                self.assertTrue(twin.startswith('# '))
                self.assertIn(home, twin)
                for target in re.findall(r'\]\(([^)]+)\)', twin):
                    self.assertTrue(target.startswith(('https://', 'mailto:')), target)
                self.assertNotIn('data-search=', twin)
                worker = (folder / 'sw.js').read_text(encoding='utf-8')
                self.assertIn("'index.md'", worker)

    def test_a_twin_is_a_document_whose_links_are_absolute(self):
        """It is meant to be pasted somewhere the page is not, so it opens
        with the page's heading and every link in it can be followed from
        anywhere - none of the `../` a page uses to reach its neighbours."""
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        slug = self.a_tool()
        twin = (self.out / slug / 'index.md').read_text(encoding='utf-8')
        self.assertTrue(twin.startswith('# '))
        self.assertIn(f'{site["domain"]}{slug}/', twin)
        for target in re.findall(r'\]\(([^)]+)\)', twin):
            with self.subTest(link=target):
                self.assertTrue(target.startswith(('https://', 'mailto:')), target)

    def test_a_twin_is_precached_with_its_tool(self):
        # So that "View as Markdown" is a link that works with the network
        # unplugged, like every other link that stays inside the folder.
        worker = (self.out / self.a_tool() / 'sw.js').read_text(encoding='utf-8')
        self.assertIn("'index.md'", worker)

    def test_direct_arrivals_can_find_a_covering_agent_index(self):
        guides = {f'{self.site["guides"]["slug"]}/index.html'}
        guides.update(f'{path.parent.relative_to(ROOT / "pages").as_posix()}/index.html'
                      for path in (ROOT / 'pages' / 'guides').glob('*/page.toml'))
        for name in self.written:
            if not name.endswith('index.html'):
                continue
            page = (self.out / name).read_text(encoding='utf-8')
            if '<meta http-equiv="refresh"' in page:
                continue
            target = (f'/{self.site["guides"]["slug"]}/llms.txt'
                      if name in guides else '/llms.txt')
            with self.subTest(page=name):
                self.assertEqual(re.findall(r'<link rel="describedby" href="([^"]+)">',
                                            page), [target])
                self.assertTrue((self.out / target.lstrip('/')).is_file())

    def test_hubs_advertise_the_production_catalogue_beside_the_browser_skill(self):
        ard = json.loads((self.out / '.well-known/ard.json').read_bytes())['entries']
        catalog = json.loads((self.out / '.well-known/ai-catalog.json').read_bytes())
        self.assertEqual(catalog, {'specVersion': '1.0', 'entries': ard})
        self.assertEqual([entry['type'] for entry in ard],
                         ['application/agent-skills+md', 'application/mcp-server-card+json',
                          'application/a2a-agent-card+json'])
        card_url = self.site['agents']['mcp']['server_card']
        self.assertEqual(card_url, 'https://mcp.abox.tools/mcp/server-card')
        self.assertEqual(ard[1]['url'], card_url)
        self.assertEqual(ard[1]['identifier'], 'urn:air:mcp.abox.tools:mcp:catalogue')
        self.assertEqual(ard[1]['trustManifest'],
                         {'identity': 'https://mcp.abox.tools/', 'identityType': 'https'})
        self.assertEqual(ard[2]['url'], 'https://mcp.abox.tools/.well-known/agent-card.json')
        self.assertEqual(ard[2]['identifier'], 'urn:air:mcp.abox.tools:a2a:catalogue')
        self.assertEqual(ard[2]['trustManifest'], ard[1]['trustManifest'])
        index = json.loads((self.out / '.well-known/agent-skills/index.json').read_bytes())
        self.assertEqual([entry['url'] for entry in index['skills']], [ard[0]['url']])
        for locale in self.locales:
            page = (self.out / locale['prefix'] / 'index.html').read_text(encoding='utf-8')
            head = page.split('</head>', 1)[0]
            with self.subTest(language=locale['lang']):
                self.assertIn('<link rel="ai-catalog" type="application/ai-catalog+json" '
                              f'href="{self.site["domain"]}.well-known/ai-catalog.json">', head)
                self.assertIn('<link rel="describedby" type="application/mcp-server-card+json" '
                              f'href="{card_url}">', head)
                self.assertNotIn('mcp-dev.abox.tools', head)
                policy = re.search(r'<meta http-equiv="Content-Security-Policy" content="(.*?)">',
                                   head, re.S)
                self.assertIsNotNone(policy)
                self.assertNotIn('mcp.abox.tools', policy[1])

    def test_a_page_of_prose_carries_neither(self):
        """There is nothing to install on a privacy policy.

        The permission goes with the manifest: a page that links no manifest
        should not be asking for the right to fetch one.
        """
        slug = sorted(path.parent.name for path in ROOT.glob('pages/*/page.toml'))[0]
        page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('rel="manifest"', page)
        self.assertNotIn('manifest-src', page)

    def test_every_language_can_be_installed_as_the_whole_site(self):
        """"abox.tools" as one app, once per language.

        The name is the site's and is not translatable, so every language
        installs an app by the same name; what differs is where it opens and
        what language it opens in. A German reader who installed from /de/ and
        landed on the English hub would have installed the wrong site.
        """
        for locale in self.locales:
            folder = locale['prefix']
            with self.subTest(lang=locale['lang']):
                manifest = json.loads((self.out / folder / 'manifest.json')
                                      .read_text(encoding='utf-8'))
                self.assertEqual(manifest['id'], f'/{folder}')
                self.assertEqual(manifest['name'], self.site['name'])
                self.assertEqual(manifest['short_name'], self.site['name'])
                self.assertEqual(manifest['lang'], locale['hreflang'])
                # And a worker over the same scope, or the installed app is a
                # shortcut that fails the moment the network does - which is the
                # one thing this site says it never does.
                self.assertTrue((self.out / folder / 'sw.js').is_file())
                page = (self.out / folder / 'index.html').read_text(encoding='utf-8')
                self.assertIn('/offline.js?v=', page)

    def test_hub_identity_agrees_in_visible_copy_metadata_and_markdown(self):
        from urllib.parse import urlsplit
        canonical_name = self.site['name']
        alternate_name = self.site['alternate_name']
        self.assertEqual(canonical_name, urlsplit(self.site['domain']).hostname)
        self.assertNotEqual(canonical_name, alternate_name)
        for locale in self.locales:
            folder = self.out / locale['prefix']
            page = (folder / 'index.html').read_text(encoding='utf-8')
            twin = (folder / 'index.md').read_text(encoding='utf-8')
            with self.subTest(language=locale['lang']):
                graph = json.loads(re.search(
                    r'<script type="application/ld\+json">(.*?)</script>', page, re.S)[1])['@graph']
                for entity_type in ('WebSite', 'Organization'):
                    entity = next(node for node in graph if node['@type'] == entity_type)
                    self.assertEqual(entity['name'], canonical_name)
                    self.assertEqual(entity['alternateName'], alternate_name)
                self.assertIn(f'<meta property="og:site_name" content="{canonical_name}">', page)
                lede = re.search(r'<p class="lede">(.*?)</p>', page, re.S)[1]
                for name in (canonical_name, alternate_name):
                    self.assertIn(name, lede)
                    self.assertIn(name, twin)

    def test_the_offline_receipt_covers_every_rebuilt_worker(self):
        import hashlib
        receipt = json.loads((self.out / 'offline-generations.json').read_text(encoding='utf-8'))
        self.assertEqual(receipt['format'], 1)
        workers = sorted(self.out.glob('**/sw.js'))
        scopes = {'/' if path.parent == self.out else
                  '/' + path.parent.relative_to(self.out).as_posix() + '/'
                  for path in workers}
        self.assertEqual(set(receipt['scopes']), scopes)
        for scope, entry in receipt['scopes'].items():
            worker = self.out / scope.strip('/') / 'sw.js'
            page = worker.with_name('index.html').read_text(encoding='utf-8')
            self.assertIn(f'data-offline-version="{entry["version"]}"', page)
            self.assertEqual(entry['worker_sha256'], hashlib.sha256(worker.read_bytes()).hexdigest())

    def test_installable_pages_name_the_exact_worker_generation(self):
        for worker in sorted(self.out.glob('**/sw.js')):
            with self.subTest(worker=worker):
                page = (worker.parent / 'index.html').read_text(encoding='utf-8')
                version = re.search(r'data-offline-version="([0-9a-f]{10})"', page)
                self.assertIsNotNone(version)
                self.assertIn(f"CACHE_VERSION = '{version[1]}'", worker.read_text(encoding='utf-8'))
                self.assertNotIn('__ABOX_OFFLINE_VERSION__', page)

    def test_the_script_that_registers_the_front_page_worker_is_written_once(self):
        self.assertTrue((self.out / 'offline.js').is_file())
        self.assertEqual(sorted(path.as_posix()
                                for path in self.out.glob('**/offline.js')),
                         [(self.out / 'offline.js').as_posix()])

    def test_no_worker_can_delete_another_worker_s_cache(self):
        """Every worker on the site claims a cache namespace of its own.

        The cache store is one per origin and every registration here shares it,
        and `activate` empties everything under its own prefix. So two workers
        sharing a prefix - or one whose prefix is a prefix of another's, which is
        what bare paths would give for `/de/` and `/de/video-zuschneiden/` -
        means opening one page silently drops another page's offline copy.

        It did. Before this rule the filter was `name !== CACHE_NAME`, so every
        worker deleted every cache on the origin but its own: two tools visited,
        one cache in the browser, and only the second of them worked offline.
        """
        prefixes = []
        for path in sorted(self.out.glob('**/sw.js')):
            found = re.search(r"CACHE_PREFIX\s*=\s*'([^']+)'",
                              path.read_text(encoding='utf-8'))
            self.assertIsNotNone(found, path)
            prefixes.append(found.group(1))

        self.assertGreater(len(prefixes), 1)
        self.assertEqual(len(set(prefixes)), len(prefixes),
                         'two workers share a cache namespace')
        for i, one in enumerate(prefixes):
            for j, other in enumerate(prefixes):
                if i != j and other.startswith(one):
                    self.fail(f'{one!r} is a prefix of {other!r}')

    def test_a_manifest_is_scoped_to_its_own_folder_in_every_language(self):
        for name in self.tool_pages() + self.hub_pages():
            folder = name[:-len('index.html')]
            with self.subTest(page=name):
                manifest = json.loads(
                    (self.out / folder / 'manifest.json').read_text(encoding='utf-8'))
                # Relative, so the app that opens is this folder and not the
                # site - and so the same two values are right in every language.
                self.assertEqual(manifest['start_url'], './')
                self.assertEqual(manifest['scope'], './')
                # The identity is written down rather than defaulted, so the
                # address can be corrected later without every reader who
                # installed the tool acquiring a second copy of it.
                self.assertEqual(manifest['id'], f'/{folder}')
                self.assertTrue(manifest['name'])

    def test_a_manifest_is_written_in_the_language_of_its_page(self):
        """And says so with the tag the rest of the page says it with.

        `hreflang`, not the folder name: Portuguese is served from /pt/ and
        advertised as pt-BR, and Chinese from /zh/ as zh-Hans. An installed app
        that claimed `pt` would be a fourth answer to a question the page, the
        sitemap and the switcher already agree on.
        """
        slug = self.a_tool()
        for locale in self.locales:
            folder = buildmod.i18n.locale_path(locale, slug).strip('/')
            with self.subTest(lang=locale['lang']):
                manifest = json.loads((self.out / folder / 'manifest.json')
                                      .read_text(encoding='utf-8'))
                self.assertEqual(manifest['lang'], locale['hreflang'])

    def test_every_icon_a_manifest_names_is_on_disk(self):
        """Nothing else would catch one that was not.

        check_links reads <a href> and never opens a manifest, and a browser
        that cannot fetch an icon does not report it either - it declines the
        install and says nothing.
        """
        for name in self.tool_pages() + self.hub_pages():
            folder = self.out / name[:-len('index.html')]
            manifest = json.loads(
                (folder / 'manifest.json').read_text(encoding='utf-8'))
            self.assertTrue(manifest['icons'])
            for icon in manifest['icons']:
                src = icon['src']
                with self.subTest(page=name, icon=src):
                    path = (self.out / src.lstrip('/') if src.startswith('/')
                            else folder / src)
                    self.assertTrue(path.is_file(), src)

    def test_a_tool_installs_as_itself_and_a_front_page_as_the_site(self):
        """Which is the whole reason there are two lists of icons.

        A launcher full of identical toolboxes tells you nothing, so a tool
        installs as the emoji beside its own heading. That icon lives in the
        tool's folder and is copied into all ten of them, so a relative `src` is
        the only form that finds the copy for the language being installed - and
        the site mark, shared by every front page, is the only one that can be
        named from the root.
        """
        tool = json.loads((self.out / self.a_tool() / 'manifest.json')
                          .read_text(encoding='utf-8'))
        site = json.loads((self.out / 'manifest.json')
                          .read_text(encoding='utf-8'))

        for icon in tool['icons']:
            with self.subTest(icon=icon['src']):
                self.assertFalse(icon['src'].startswith('/'))
        for icon in site['icons']:
            with self.subTest(icon=icon['src']):
                self.assertTrue(icon['src'].startswith('/'))

    def test_a_tool_ships_a_maskable_icon_and_a_plain_one(self):
        """Android crops an icon and Chrome on the desktop does not, so a tool
        that shipped only one of the two either loses its edges on a phone or
        looks lost in a window on a laptop."""
        manifest = json.loads((self.out / self.a_tool() / 'manifest.json')
                              .read_text(encoding='utf-8'))
        purposes = [icon.get('purpose') for icon in manifest['icons']]
        self.assertIn('maskable', purposes)
        self.assertIn(None, purposes)

    def test_a_manifest_is_precached_with_the_page_it_belongs_to(self):
        slug = self.a_tool()
        worker = (self.out / slug / 'sw.js').read_text(encoding='utf-8')
        self.assertIn("'manifest.json'", worker)

    def test_a_tool_page_carries_a_policy_and_its_structured_data(self):
        slug = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]
        page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
        self.assertIn('Content-Security-Policy', page)
        self.assertIn('application/ld+json', page)
        self.assertIn('WebApplication', page)

    def test_the_stylesheet_is_asked_for_by_a_versioned_url(self):
        slug = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]
        page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
        self.assertIn('styles.css?v=', page)

    def test_the_service_worker_precaches_that_same_url(self):
        # A mismatch would leave the tool styled online and bare offline.
        slug = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]
        page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
        worker = (self.out / slug / 'sw.js').read_text(encoding='utf-8')
        version = page.split('styles.css?v=')[1].split('"')[0].split("'")[0]
        self.assertIn(f'styles.css?v={version}', worker)

    def test_the_frame_loads_the_information_marks_on_a_page_that_has_them(self):
        """Nothing in a tool calls this module, so the page's tag is all there
        is: a paired tool for the mark the frame draws, the receipt tool for the
        one it asks for, and no third request on a page with none."""
        for slug, marks in (('voice-oncall', True), ('receipt-invoice-extractor', True),
                            ('stack-images', False)):
            page = self.out / slug / 'index.html'
            if not page.is_file():
                continue
            with self.subTest(tool=slug):
                self.assertEqual(marks, '<script type="module" src="src/shared/info-tip.js?v='
                                 in page.read_text(encoding='utf-8'))
                self.assertEqual(marks, (self.out / slug / 'src/shared/info-tip.js').is_file())

    def test_every_module_is_asked_for_by_one_versioned_url_everywhere(self):
        """The page's two module tags, its modulepreloads, every relative
        import inside the emitted modules, and the worker's precache list all
        name a module by the same `?v=<hash>`. Any one of them bare, or on a
        different version, is a way for a deploy to pair a new page with a
        stale module - see sitelib.version_imports."""
        for slug in ('stack-images', self.a_tool()):
            if not (self.out / slug / 'index.html').is_file():
                continue
            with self.subTest(tool=slug):
                page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
                worker = (self.out / slug / 'sw.js').read_text(encoding='utf-8')
                version = page.split('src="src/main.js?v=')[1].split('"')[0]
                self.assertRegex(version, r'^[0-9a-f]{10}$')
                self.assertIn(f'src="src/shared/trust.js?v={version}"', page)
                self.assertIn(f'href="src/main.js?v={version}"', page)
                self.assertIn(f"'src/main.js?v={version}'", worker)
                self.assertNotIn("'src/main.js'", worker)
                for module in sorted((self.out / slug / 'src').rglob('*.js')):
                    text = module.read_text(encoding='utf-8')
                    bare = re.findall(r"""(?:import|from)\s*\(?\s*['"](\.\.?/[^'"]+)['"]""", text)
                    with self.subTest(module=module.name):
                        for specifier in bare:
                            self.assertTrue(specifier.endswith(f'?v={version}'),
                                            f'{specifier} is not on this deploy\'s version')

    def test_codec_probe_workers_ship_on_the_same_version_and_offline_cache(self):
        """Moving a capability check off the page must also work after reload
        without a network. A missing shared part, bare URL or stale precache
        would otherwise make a supported encoder look unavailable.
        """
        consumers = [
            path.parent.name for path in sorted(ROOT.glob('tools/*/tool.toml'))
            if 'codec-support' in buildmod.sitelib.load_toml(path).get('js_parts', [])
        ]
        self.assertTrue(consumers)
        for minify in (False, True):
            out, _ = site_build(minify=minify)
            for slug in consumers:
                for locale in self.locales:
                    folder = out / buildmod.i18n.locale_path(locale, slug).strip('/')
                    with self.subTest(tool=slug, lang=locale['lang'], minify=minify):
                        page = (folder / 'index.html').read_text(encoding='utf-8')
                        version = re.search(r'src="src/main\.js\?v=([0-9a-f]{10})"', page)
                        self.assertIsNotNone(version)
                        expected = f'codec-support-worker.js?v={version[1]}'
                        helper = (folder / 'src/shared/codec-support.js').read_text(encoding='utf-8')
                        self.assertIn(f'./{expected}', helper)
                        self.assertTrue((folder / 'src/shared/codec-support-worker.js').is_file())
                        service_worker = (folder / 'sw.js').read_text(encoding='utf-8')
                        self.assertIn(f'src/shared/{expected}', service_worker)

    def test_share_text_shows_its_code_version_in_every_language(self):
        """A diagnostic label must identify the code actually loaded, and
        changing the page's language must not invent a code mismatch between
        devices that run the same sharing implementation.
        """
        versions = set()
        for locale in self.locales:
            folder = buildmod.i18n.locale_path(locale, 'share-text').strip('/')
            page = (self.out / folder / 'index.html').read_text(encoding='utf-8')
            with self.subTest(lang=locale['lang']):
                shown = re.findall(
                    r'<code\b[^>]*\bid="tool-version"[^>]*>([0-9a-f]{10})</code>',
                    page)
                self.assertEqual(len(shown), 1,
                                 'the page must show one generated tool version')
                loaded = re.search(r'src="src/main\.js\?v=([0-9a-f]{10})"', page)
                self.assertIsNotNone(loaded)
                self.assertEqual(shown[0], loaded[1])
                versions.add(shown[0])
        self.assertEqual(len(versions), 1,
                         'translated pages must identify the same sharing code')

    def test_a_tool_pages_links_leave_in_a_new_tab_except_the_switcher(self):
        """Every link away from a tool page opens elsewhere - see frame().

        A tool page holds work in progress, so a footer or related-tool link
        that replaced the page would throw a loaded file away. The exemptions
        are each exempt for a stated reason: the language switchers, whose
        links are this same page in another tongue; in-page anchors, which do
        not leave; result links, which carry the download attribute; the
        carry-on row, which is hidden until its script takes over the click;
        and the mailto link, which opens a mail client rather than a tab.
        Checked in the built pages so a link added anywhere - a template, a
        tool's own body - cannot quietly go back to replacing the page.
        """
        exempt = re.compile(
            r'<details class="lang-pick".*?</details>'
            r'|<nav class="lang-switch".*?</nav>'
            r'|<div class="lang-auto".*?</div>'
            r'|<nav class="handoff".*?</nav>', re.S)
        anchors = re.compile(r'<a\s[^>]*>')
        for name in self.tool_pages():
            text = exempt.sub('', (self.out / name).read_text(encoding='utf-8'))
            for tag in anchors.findall(text):
                if 'href=' not in tag or 'href="#' in tag:
                    continue
                if 'href="mailto:' in tag or re.search(r'\sdownload[\s>=]', tag):
                    continue
                with self.subTest(page=name, tag=tag):
                    self.assertIn('target="_blank"', tag)

    def test_every_numbered_step_is_on_the_page_and_only_the_last_one_waits(self):
        """What a tool can do is readable before a file is handed over.

        A step that appears only once the work has started tells somebody
        nothing while they are deciding whether to start it, and this site asks
        for people's files - so the whole job is on the page from the first
        paint. The step that acts is the exception: it is there, and greyed,
        until there is something to act on, which shared/js/file-picker.js
        clears the moment a file arrives.

        Panels that are not numbered steps are not covered. The GIF analyser's
        findings and the DICOM viewer's facts have nothing to say before a
        file, and four empty boxes would be worse than none.

        The last rule is the one that matters most: the card holding the file
        input can never be the waiting one. Two tools have a single numbered
        step, and that step IS the picker - marking it inert made the tool
        impossible to use at all, which is how this test came to exist.
        """
        card = re.compile(r'<section class="card"([^>]*)>(.*?)</section>', re.S)
        step = re.compile(r'class="step"')

        for name in self.tool_pages():
            text = (self.out / name).read_text(encoding='utf-8')
            cards = [(m.group(1), m.group(2)) for m in card.finditer(text)]
            steps = [(attrs, inner) for attrs, inner in cards if step.search(inner)]
            if not steps:
                continue

            with self.subTest(page=name):
                for attrs, inner in steps:
                    heading = re.search(r'<h2[^>]*>(.*?)</h2>', inner, re.S)
                    where = ' '.join(re.sub(r'<[^>]+>', '', heading.group(1)).split())[:40]
                    self.assertNotIn(
                        ' hidden', attrs,
                        f'the step "{where}" starts hidden, so what this tool '
                        f'does cannot be read before a file is chosen')

                waiting = [(attrs, inner) for attrs, inner in cards if ' inert' in attrs]
                self.assertLessEqual(
                    len(waiting), 1,
                    'more than one card waits; only the step that acts should')
                for attrs, inner in waiting:
                    self.assertNotIn(
                        'id="file-input"', inner,
                        'the card holding the file input is inert, so there is '
                        'no way to give the tool a file at all')
                if waiting:
                    self.assertIs(
                        waiting[0][0], steps[-1][0],
                        'the waiting card is not the last numbered step')

    def test_a_tool_page_asks_its_question(self):
        """The panel, and the one script that can act on it.

        Both halves, because either on its own is a page that looks right and
        does nothing: markup with no script never appears, and a script with no
        markup returns on its first line.
        """
        slug = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]
        page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
        self.assertIn('id="feedback"', page)
        self.assertIn(f'data-tool="{slug}"', page)
        self.assertIn('/feedback.js?v=', page)
        self.assertTrue((self.out / 'feedback.js').is_file())

    def test_the_question_is_asked_in_the_language_of_the_page(self):
        """A translated tool page asks in that language, not in English.

        The frame's words fall back to English wherever a locale has not
        written them, and a fallback is not an error - so without this, adding a
        string to the frame and never translating it would show up as an English
        sentence in the middle of a Japanese page and nothing would say so.

        Read off the two <p class="feedback-q"> the panel renders rather than
        off the whole page, because the whole page also carries the partial's
        own comment, and that comment quotes the English question.
        """
        finished = [locale for locale in self.locales
                    if not locale['is_base'] and locale['complete']]
        if not finished:
            self.skipTest('no locale has finished the frame')

        def questions(page):
            return re.findall(r'<p class="feedback-q">(.*?)</p>',
                              page.read_text(encoding='utf-8'), re.S)

        slug = sorted(p.parent.name for p in ROOT.glob('tools/*/tool.toml'))[0]
        english = questions(self.out / slug / 'index.html')
        self.assertEqual(len(english), 2, 'the panel asks two questions')

        for locale in finished:
            with self.subTest(lang=locale['lang']):
                path = buildmod.i18n.locale_path(locale, slug).strip('/')
                asked = questions(self.out / path / 'index.html')
                self.assertEqual(len(asked), len(english))
                for said, in_english in zip(asked, english):
                    self.assertNotEqual(said.strip(), in_english.strip())

    def test_the_hub_does_not_ask_it(self):
        """Nothing to download there, so nothing to ask about."""
        hub = (self.out / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('id="feedback"', hub)
        self.assertNotIn('feedback.js', hub)

    def test_a_vendored_engine_is_copied_and_precached(self):
        """Any tool with a vendor/ folder gets it byte for byte, and cached.

        Read off the repository rather than naming the one tool that has one:
        the rule is about the folder, not about libheif, and a second vendored
        engine should not also mean remembering to edit a test.
        """
        vendored = sorted(ROOT.glob('tools/*/vendor'))
        if not vendored:
            self.skipTest('no tool vendors anything')

        for folder in vendored:
            slug = folder.parent.name
            worker = (self.out / slug / 'sw.js').read_text(encoding='utf-8')
            for source in sorted(folder.rglob('*')):
                if not source.is_file():
                    continue
                name = f'vendor/{source.relative_to(folder).as_posix()}'
                with self.subTest(file=f'{slug}/{name}'):
                    built = self.out / slug / name
                    self.assertTrue(built.is_file(), name)
                    # Byte for byte: a codec that went through the minifier, or
                    # through anything else, is not the codec that was audited.
                    self.assertEqual(built.read_bytes(), source.read_bytes())
                    # And offline, or the tool stops working with the network
                    # unplugged, which is the one thing it promises.
                    # An engine most visitors never need waits in on-demand/,
                    # and must not be fetched on every first visit.
                    if name.startswith('vendor/on-demand/'):
                        self.assertNotIn(f"'{name}'", worker)
                    else:
                        self.assertIn(f"'{name}'", worker)

    # -- the language a visitor is served ---------------------------------
    #
    # shared/lang.js reads the page rather than being told about it: the set of
    # languages it may send somebody to is the rel="alternate" set in the head,
    # which is the same set the sitemap and the switcher come from. So what is
    # worth testing here is that the three parts are on the page at all, and
    # that they agree with each other - a switcher on a page with no alternates
    # would be a control that offers a language the crawler is not told exists.

    def test_the_language_script_is_written_once_at_the_root(self):
        self.assertTrue((self.out / 'lang.js').is_file())
        # Written by the Emitter rather than copied by copy_shared, so that it
        # is minified like every other script the site serves.
        self.assertIn('abox-lang', (self.out / 'lang.js').read_text(encoding='utf-8'))

    def test_the_handoff_row_names_tools_that_exist_at_their_local_address(self):
        """The carry-the-result-on row - see shared/handoff.js.

        Three claims, checked in the built pages rather than the config: a tool
        that declares targets renders the row with each target as a link to
        that tool's address in the same language; the link's data-slug is the
        English slug, because that is the key the next page takes the file out
        of storage by; and every tool page - senders and receivers alike -
        asks for /handoff.js, since the receiving half is what feeds a carried
        file through the picker.
        """
        senders = {tool.parent.name: buildmod.sitelib.load_toml(tool).get('handoff', [])
                   for tool in ROOT.glob('tools/*/tool.toml')}
        self.assertTrue(any(senders.values()), 'no tool declares handoff targets')

        for name in self.tool_pages():
            text = (self.out / name).read_text(encoding='utf-8')
            with self.subTest(page=name):
                self.assertIn('/handoff.js?v=', text)

        for locale in self.locales:
            by_slug = {slug: buildmod.i18n.locale_path(locale, slug).strip('/')
                       for slug in senders}
            for slug, targets in senders.items():
                if not targets:
                    continue
                page = (self.out / by_slug[slug] / 'index.html'
                        ).read_text(encoding='utf-8')
                with self.subTest(locale=locale['lang'], tool=slug):
                    self.assertIn('<nav class="handoff"', page)
                    for target in targets:
                        self.assertIn(f'data-slug="{target}"', page)
                        folder = by_slug[target].split('/')[-1]
                        self.assertIn(f'href="../{folder}/"', page)

    def test_source_handoffs_use_local_tool_addresses_and_accept_both_files(self):
        senders = {path.parent.name: buildmod.sitelib.load_toml(path).get('source_handoff', [])
                   for path in ROOT.glob('tools/*/tool.toml')}
        english = (self.out / 'text-diff/index.html').read_text(encoding='utf-8')
        self.assertIn('id="csv-pipeline"', english)
        self.assertNotIn('<nav class="handoff"', english)
        receiver = (self.out / 'stitch-tables/index.html').read_text(encoding='utf-8')
        self.assertRegex(receiver, r'<input[^>]*id="file-input"[^>]*multiple')
        for locale in self.locales:
            for slug, targets in senders.items():
                if not targets:
                    continue
                folder = buildmod.i18n.locale_path(locale, slug).strip('/')
                page = (self.out / folder / 'index.html').read_text(encoding='utf-8')
                # Translated bodies adopt optional actions when translated.
                if 'id="csv-pipeline"' not in page:
                    continue
                for target in targets:
                    with self.subTest(locale=locale['lang'], tool=slug, target=target):
                        target_folder = buildmod.i18n.locale_path(locale, target).strip('/').split('/')[-1]
                        self.assertIn(f'href="../{target_folder}/"', page)
                        self.assertIn(f'data-slug="{target}"', page)

    def test_a_tool_that_offers_a_handoff_has_a_result_the_row_can_find(self):
        """A sender needs somewhere for shared/handoff.js to look.

        The row reads the page's finished work out of the DOM, because it is a
        frame script and has no access to the tool's own variables. It knows
        two shapes: the single `#download` anchor a one-result tool declares,
        and the per-result links a batch tool builds inside `.result-list`. A
        tool with neither renders the row and then never reveals it - the
        offer is in the markup, in fifteen languages, and no visitor ever sees
        it, which is the failure this catches. It is exactly how the row came
        to be missing from the compressor, the resizer and the rest for as
        long as the script looked for `#download` alone.

        Checked in each tool's own body.html rather than the built page,
        because that is where the answer would have to be fixed, and a batch
        tool's rows do not exist until it has run.
        """
        senders = {tool.parent.name
                   for tool in ROOT.glob('tools/*/tool.toml')
                   if buildmod.sitelib.load_toml(tool).get('handoff')}
        self.assertTrue(senders, 'no tool declares handoff targets')

        for slug in sorted(senders):
            body = (ROOT / 'tools' / slug / 'body.html').read_text(encoding='utf-8')
            with self.subTest(tool=slug):
                self.assertTrue(
                    'id="download"' in body or 'result-list' in body,
                    f'{slug} offers a handoff but has neither a #download '
                    'anchor nor a .result-list for the row to read')

    def test_a_tool_page_carries_its_work_across_a_language_switch(self):
        """shared/lang-keep.js, on every tool page and nowhere else.

        Three claims, and each of them is a way the feature silently does
        nothing. The script has to be on the page at a versioned URL, or a
        service worker keeps the copy it cached before this existed. It has to
        be ABOVE src/main.js, because it listens on the file input and the
        picker's own listener - added when that module runs - clears the input
        as its first act, so a script registered afterwards would find nothing
        to carry. And it belongs on tool pages only: a guide has no work to
        keep, and putting it there would be a database opened for nothing.
        """
        version = buildmod.sitelib.text_hash(
            (self.out / 'lang-keep.js').read_text(encoding='utf-8'))
        asked = f'<script src="/lang-keep.js?v={version}" defer></script>'

        pages = self.tool_pages()
        self.assertTrue(pages)
        for name in pages:
            text = (self.out / name).read_text(encoding='utf-8')
            with self.subTest(page=name):
                self.assertIn(asked, text)
                self.assertLess(text.index(asked), text.index('src="src/main.js?v='),
                                'it has to be listening before the picker is')

        for name in self.written:
            if not name.endswith('.html') or name in pages:
                continue
            with self.subTest(page=name):
                self.assertNotIn('lang-keep.js',
                                 (self.out / name).read_text(encoding='utf-8'))

    def test_every_page_asks_for_the_language_script_by_a_versioned_url(self):
        """One URL, root-absolute, the same on every page in every language.

        The version matters more here than it does for the stylesheet: a tool
        page's service worker caches whatever same-origin file it is asked for,
        and its cache is only emptied when one of the files it was built with
        changes - which this one is not.
        """
        # This build does not minify, so the file on disk is the string that
        # was hashed, byte for byte.
        version = buildmod.sitelib.text_hash(
            (self.out / 'lang.js').read_text(encoding='utf-8'))
        asked = f'<script src="/lang.js?v={version}"></script>'
        for name in self.written:
            if not name.endswith('.html'):
                continue
            with self.subTest(page=name):
                self.assertIn(asked, (self.out / name).read_text(encoding='utf-8'))

    def test_the_notice_is_hidden_in_the_markup(self):
        """A redirect nobody made cannot leave a notice about one behind.

        The box is rendered on every page and unhidden only by the script, on a
        page it has just sent somebody to. With the script blocked it is markup
        and nothing else.
        """
        page = (self.out / 'zh' / 'index.html').read_text(encoding='utf-8')
        self.assertIn('<div class="lang-auto" id="lang-auto" role="status" hidden>',
                      page)

    def test_every_page_offers_a_way_out_of_the_language_it_is_in(self):
        """The control is for a person, and a person can always want it.

        This used to be judged per page, together with the hreflang set, on the
        reasoning that the three had to be one answer to one question. The
        result was that a tool nobody had translated yet had fewer than two
        languages to offer and rendered no control at all - five tool pages
        shipped with no way to change language from them.
        """
        for name in self.written:
            if not name.endswith('.html') or name == '404.html':
                continue
            text = (self.out / name).read_text(encoding='utf-8')
            with self.subTest(page=name):
                self.assertIn('<details class="lang-pick">', text)
                self.assertIn('class="lang-switch"', text)

    def test_a_page_never_advertises_a_language_it_does_not_offer(self):
        """What the old rule was really protecting, and this keeps.

        The switcher may now offer MORE than the hreflang set names: it lists
        every published language, marking the ones whose copy of this page is
        still English. What it may never do is name a language in the head that
        a reader cannot then reach from the page - that is the disagreement
        Search Console reports as an hreflang set that does not reciprocate.
        """
        for name in self.written:
            if not name.endswith('.html') or name == '404.html':
                continue
            text = (self.out / name).read_text(encoding='utf-8')
            advertised = set(re.findall(r'<link rel="alternate" hreflang="([^"]+)"',
                                        text)) - {'x-default'}
            if not advertised:
                continue
            switch = text.split('class="lang-switch"', 1)[1]
            offered = set(re.findall(r'(?:hreflang|data-lang|lang)="([^"]+)"', switch))
            with self.subTest(page=name):
                self.assertTrue(advertised <= offered,
                                f'{sorted(advertised - offered)} advertised but '
                                'not offered')

    def test_a_page_nobody_has_translated_offers_english_and_only_english(self):
        """A page no other language has names no alternate in its head, lists no
        language it has not got - and still renders the control, because English
        is the way out of a page the reader cannot read.

        Which page that is comes off the build rather than being named here.
        This used to be spelled `gif-analyzer`, and it failed the day
        gif-analyzer was translated: a test breaking because the site got
        better. Every page now exists in every language, so the loop below
        runs on nothing today, and runs again the moment a tool ships - a tool
        page is written before its translations are, and that is the day this
        markup has to hold.

        Which is why the rule itself is not tested here. `alternates` and
        `switcher` are checked directly, on locales made up for the purpose, in
        test_i18n.APageNobodyHasTranslatedYet; what this adds is that the
        templates render that state the way the functions describe it. The pair
        above covers the other half - a page that DOES name alternates - and
        skips exactly the pages this one looks at.

        A page in a language the site does not offer also names no alternate,
        and it is not this state: it belongs to no cluster, so it annotates
        none, but it is fully translated and it offers every language the site
        does have, because the reader who landed on it has to be able to
        leave. "No alternates" stopped meaning "nobody has translated this" the
        day that list existed - so those pages are skipped here and checked by
        test_a_page_the_site_does_not_offer_still_offers_a_way_out instead.
        """
        for name in self.written:
            if not name.endswith('.html') or name == '404.html':
                continue
            if name.split('/')[0] in self.unadvertised:
                continue
            text = (self.out / name).read_text(encoding='utf-8')
            if '<link rel="alternate" hreflang=' in text:
                continue
            switch = text.split('class="lang-switch"', 1)[1].split('</nav>', 1)[0]
            with self.subTest(page=name):
                self.assertIn('<details class="lang-pick">', text)
                self.assertEqual(switch.count('<li>'), 1)
                # And that one entry is English, whatever language the frame
                # around it is in. `lang` rather than `hreflang`, because the
                # entry for the language you are already in is a span with no
                # href to describe.
                self.assertIn('lang="en"', switch)
                for absent in ('lang-partial', 'data-lang'):
                    self.assertNotIn(absent, switch)

    def test_the_switcher_links_this_page_and_not_the_front_door(self):
        """Somebody reading the privacy page who asks for another language
        wants the privacy page in it. The other hub is reached from this hub;
        the other privacy page is reached from this one.

        The language is taken off the published list rather than named here.
        This used to spell out German, and it broke the day German came off
        that list - the same failure mode the test above records, a test naming
        a thing the site is free to change its mind about.
        """
        page = (self.out / 'privacy' / 'index.html').read_text(encoding='utf-8')
        others = [locale for locale in buildmod.i18n.published(self.locales)
                  if not locale['is_base']]
        self.assertTrue(others, 'no language but English is offered')
        for other in others:
            href = buildmod.i18n.locale_path(other, 'privacy').strip('/')
            with self.subTest(lang=other['lang']):
                self.assertIn(
                    f'<a href="/{href}/" lang="{other["hreflang"]}" '
                    f'hreflang="{other["hreflang"]}">{other["endonym"]}</a>', page)

    def test_every_hub_lists_the_tools_that_language_has(self):
        """A hub lists what its language has: all of them, or all but the ones
        held back.

        Both halves matter, and the first is the one that was missing. A page
        held back until it is translated stays out of the sitemap, the hreflang
        set and the switcher, and it has to stay off the hub too - it was
        appearing on /zh/ as a card among the Chinese ones, under an English
        name, leading to a page serving English under `lang="zh-Hans"`.

        The other half is here because leaving it out cost an afternoon. The
        first attempt at that filter emptied the ENGLISH hub of all forty-two
        tools and the whole of this file still passed: English carries a debt
        entry for every page it has - it is the source, not a language that
        owes anything - so the filter has to let the base through before it
        reads that dict. Nothing here noticed a front page with no tools on it.

        And this test, written to catch exactly that, did not either - because
        it read the whole file for the slug, and the FOOTER of a hub links
        every tool the language has whether or not a single card was drawn.
        The half of the guard build_hub was missing shipped to dev under a
        green suite. So what it looks for now is the card's own anchor, which
        nothing but a card writes.
        """
        slugs = sorted(path.parent.name for path in (ROOT / 'tools').glob('*/tool.toml'))
        self.assertGreater(len(slugs), 1)
        for locale in self.locales:
            hub = (self.out / locale['prefix'] / 'index.html').read_text(encoding='utf-8')
            for slug in slugs:
                has = locale['is_base'] or not locale['debt'].get(slug)
                # The card's anchor, not the slug: the href the hub writes is
                # relative, so a bare `<slug>/"` matches the footer link too
                # and a hub with no cards at all passes.
                linked = (f'class="tool-card" href="'
                          f'{locale["slugs"].get(slug, slug)}/"') in hub
                with self.subTest(lang=locale['lang'], tool=slug):
                    self.assertEqual(
                        linked, has,
                        f'{locale["lang"]} '
                        + ('has' if has else 'does not have')
                        + f' {slug} and its hub '
                        + ('does not link it' if has else 'links it anyway'))

    def test_no_template_tag_survives_into_the_output(self):
        for name in self.written:
            if not name.endswith('.html'):
                continue
            with self.subTest(page=name):
                text = (self.out / name).read_text(encoding='utf-8')
                self.assertNotIn('{{', text)
                self.assertNotIn('{%', text)

    def test_the_sitemap_lists_every_page_of_a_published_language(self):
        """Every page that is offered to a reader is offered to a crawler.

        Published, not built - and published a page at a time. A locale whose
        locale.toml says complete = false is built, so it can be read and
        reviewed at a real address, and is kept out of the sitemap entirely. A
        locale that IS published still keeps out the individual pages it has not
        translated yet. The companion test below checks the other half of that,
        which is the half that matters: nothing half-translated is ever
        advertised.
        """
        sitemap = (self.out / 'sitemap.xml').read_text(encoding='utf-8')
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        for name in self.written:
            if not name.endswith('index.html') or self.unpublished(name):
                continue
            slug = name[:-len('index.html')]
            with self.subTest(page=slug or '/'):
                self.assertIn(f'{site["domain"]}{slug}', sitemap)

    def test_the_roadmap_is_kept_out_of_the_sitemap(self):
        """The one page on this site that is built, linked and not indexed.

        It is a list of tools that do not exist yet. That is worth saying to a
        reader who wants to know where this is going, and it is, to a search
        engine, a page about nothing anybody can use - the "under construction"
        page every set of quality guidelines names by that name. Fifteen
        translations of it in an index is fifteen chances to be judged on the
        half of the site that has not been built.

        The page keeps its footer link and its address. The other half of the
        decision is `noindex, follow` in templates/roadmap.html, and the two
        have to agree or the site asks to be indexed and refuses in the same
        breath - which is why this checks both.
        """
        sitemap = (self.out / 'sitemap.xml').read_text(encoding='utf-8')
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        self.assertTrue(self.roadmap_pages, 'no roadmap page to check')
        for slug in sorted(self.roadmap_pages):
            with self.subTest(page=slug):
                self.assertNotIn(f'<loc>{site["domain"]}{slug}/</loc>', sitemap)
                page = (self.out / slug / 'index.html').read_text(encoding='utf-8')
                self.assertIn('name="robots" content="noindex, follow"', page)

    def test_an_unfinished_language_is_not_in_the_sitemap(self):
        """The point of `complete = false`.

        A half-translated page invited into an index is how a site ends up
        ranking its untranslated half for the wrong language, and the damage
        outlasts the fix. So the sitemap, the hreflang tags and the language
        switcher are all built from one list of finished languages - see
        i18n.published - and this checks the first of the three.
        """
        sitemap = (self.out / 'sitemap.xml').read_text(encoding='utf-8')
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        hidden = [name for name in self.written if self.unpublished(name)]
        self.assertTrue(hidden, 'no unfinished locale in the tree to check')
        for name in hidden:
            # The whole URL, not the path fragment. A bare "es/" is a substring
            # of "guides/", so a locale prefix that happens to fall inside an
            # English slug would report itself as published when it is not.
            slug = name[:-len('index.html')]
            with self.subTest(page=slug):
                self.assertNotIn(f'<loc>{site["domain"]}{slug}</loc>', sitemap)

    def test_every_published_language_has_a_feed_and_no_other_does(self):
        """The fourth thing built from i18n.published, held to the same rule.

        A feed for a language nobody is told about would be a way back into the
        half-translated pages that the sitemap, the hreflang set and the
        switcher all exist to keep out - and a quieter one, because a feed
        reader keeps the URL after the site stops offering it.
        """
        feeds = {name for name in self.written if name.endswith('feed.xml')}
        for locale in buildmod.i18n.published(self.locales):
            with self.subTest(lang=locale['lang']):
                self.assertIn(f'{locale["prefix"]}feed.xml', feeds)
        for lang in self.unfinished:
            with self.subTest(lang=lang):
                self.assertNotIn(f'{lang}/feed.xml', feeds)

    def test_a_feed_is_well_formed_and_stays_in_its_own_language(self):
        """Two failures at once, because they have the same cause.

        A feed is XML that nothing in this build parses, so a stray character
        in a title would ship and only break in the reader - and every title
        here comes from a TOML file where an author may well write an ampersand.
        The second half is the one that would be embarrassing: a German
        subscriber sent to English pages. Both come of assembling entries by
        hand, so both are checked on the built files rather than on the values
        that went into them.
        """
        atom = '{http://www.w3.org/2005/Atom}'
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        for locale in buildmod.i18n.published(self.locales):
            home = buildmod.i18n.locale_url(locale, '', site)
            with self.subTest(lang=locale['lang']):
                feed = ElementTree.parse(
                    self.out / locale['prefix'] / 'feed.xml').getroot()
                entries = feed.findall(f'{atom}entry')
                self.assertTrue(entries, 'a feed with no entries in it')
                for entry in entries:
                    link = entry.find(f'{atom}link').get('href')
                    self.assertTrue(
                        link.startswith(home),
                        f'{locale["lang"]} feed points outside its language: {link}')

    def test_every_page_offers_the_feed_of_its_own_language(self):
        """A file nothing links to is a file nobody subscribes to.

        And the language has to match: the German pages offering the English
        feed would be the hreflang mistake again, in a place no crawler reports.
        """
        for locale in buildmod.i18n.published(self.locales):
            expected = f'href="/{locale["prefix"]}feed.xml"'
            pages = [name for name in self.written
                     if name.endswith('index.html')
                     and name.startswith(locale['prefix'])
                     and self.locale_of(name) == locale['prefix']]
            self.assertTrue(pages, f'no pages built for {locale["lang"]}')
            for name in pages:
                with self.subTest(page=name):
                    text = (self.out / name).read_text(encoding='utf-8')
                    self.assertIn(expected, text)

    def locale_of(self, name):
        """The locale prefix a built page sits under, '' for English.

        Worked out from the tree rather than from the locale list, so that a
        page under a slug that merely begins with a language's letters is not
        mistaken for a page in that language.
        """
        head = name.split('/', 1)[0]
        known = {locale['lang'] for locale in self.locales}
        return f'{head}/' if head in known else ''

    def test_an_unfinished_language_is_never_offered(self):
        """The other two of the three: no page anywhere points at it.

        Checked over every page of every language, English included, because
        reciprocity is the property that matters - one page still advertising a
        language the rest of the site has withdrawn is exactly the state Search
        Console reports and nobody can reproduce by looking at one file.
        """
        for locale in self.unfinished:
            for name in self.written:
                if not name.endswith('.html'):
                    continue
                with self.subTest(page=name, lang=locale):
                    text = (self.out / name).read_text(encoding='utf-8')
                    self.assertNotIn(f'hreflang="{locale}"', text)
                    self.assertNotIn(f'href="/{locale}/"', text)

    # -- the frozen languages ---------------------------------------------
    #
    # Thirteen translations are no longer built: they are served as they were
    # deployed, from A-Box-of-Tools/translations, and the deploy copies them in
    # beside the build. Two things have to stay true for that to work, and a
    # build is the only place either can be seen. It must not write any of
    # their folders, or the deploy would find the same folder twice. And no page
    # it writes may link into them, because a preview carries the build alone:
    # a link from a built page into a frozen folder would be a broken link on
    # every preview and a link nobody tested anywhere else.

    def test_a_frozen_language_is_not_built(self):
        frozen = self.site.get('frozen_languages', [])
        self.assertTrue(frozen, 'nothing is frozen; test is moot')
        for lang in frozen:
            with self.subTest(lang=lang):
                self.assertFalse((self.out / lang).exists())
                self.assertFalse(any(name.startswith(f'{lang}/') for name in self.written))

    def test_no_page_the_build_writes_links_into_a_frozen_language(self):
        prefixes = [f'"/{lang}/' for lang in self.site.get('frozen_languages', [])]
        for name in self.written:
            if not name.endswith('.html'):
                continue
            text = (self.out / name).read_text(encoding='utf-8')
            with self.subTest(page=name):
                self.assertEqual([p for p in prefixes if p in text], [])

    def test_a_language_the_site_does_offer_is_left_indexable(self):
        """The other side of it, so a bug that noindexed everything would show.

        English and any language still on the list keep asking to be found, and
        say nothing about robots at all - the absence of the tag is the claim.
        """
        offered = [locale for locale in self.locales
                   if locale['complete'] and locale['advertised']]
        pages = ['index.html', f'{self.a_tool()}/index.html']
        pages += [f'{locale["prefix"]}index.html' for locale in offered]
        for name in pages:
            with self.subTest(page=name):
                page = (self.out / name).read_text(encoding='utf-8')
                self.assertNotIn('name="robots"', page)

    # -- /llms.txt ------------------------------------------------------
    #
    # The plain-text index, for a reader that fetches one address and decides
    # from it whether the site is worth mentioning. Everything checked here is
    # a way that file can be wrong without anything else on the site noticing:
    # a tool missing from it, markup leaking into it, a blockquote that ends
    # early, or a language offered before it is finished.

    def test_llms_indexes_are_written(self):
        for name in ('llms.txt', 'llms-guides.txt',
                     f'{self.site["guides"]["slug"]}/llms.txt'):
            with self.subTest(index=name):
                self.assertIn(name, self.written)
                self.assertTrue((self.out / name).is_file())

    def test_llms_txt_begins_with_the_site_name_as_a_heading(self):
        """The one thing the format requires, and the one thing a reader of it
        keys on."""
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        first = (self.out / 'llms.txt').read_text(encoding='utf-8').splitlines()[0]
        self.assertEqual(first, f'# {site["name"]}')

    def test_the_llms_txt_summary_is_one_line(self):
        """A wrapped blockquote is a blockquote until markdown reads its second
        line as something else - and this summary's second line began with a
        dash, which is a list, which ends the quote. It is collapsed to one
        line in build_llms for that reason, so this is the guard on it."""
        lines = (self.out / 'llms.txt').read_text(encoding='utf-8').splitlines()
        quote = next(i for i, line in enumerate(lines) if line.startswith('> '))
        self.assertEqual(lines[quote + 1], '')

    def test_llms_indexes_stay_within_the_agent_discovery_character_budget(self):
        """Each discovery fetch needs room for the entries it helps a reader pick.

        The full guide list has its own address rather than taking that room
        away from the tools as the catalogue grows.
        """
        for name in ('llms.txt', 'llms-guides.txt'):
            with self.subTest(index=name):
                text = (self.out / name).read_text(encoding='utf-8')
                self.assertLess(len(text), 30_000,
                                f'Keep {name} below 30,000 characters.')

    def test_llms_txt_lists_every_tool(self):
        text = (self.out / 'llms.txt').read_text(encoding='utf-8')
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        slugs = sorted(path.parent.name for path in ROOT.glob('tools/*/tool.toml'))
        self.assertTrue(slugs)
        for slug in slugs:
            with self.subTest(tool=slug):
                self.assertIn(f'({site["domain"]}{slug}/)', text)

    def test_llms_txt_links_to_the_full_guide_index(self):
        text = (self.out / 'llms.txt').read_text(encoding='utf-8')
        section = text.split('## Guides', 1)[1].split('\n## ', 1)[0]
        self.assertIn(f'({self.site["domain"]}{self.site["guides"]["slug"]}/llms.txt)', section)

    def test_the_section_guide_index_keeps_the_original_address_compatible(self):
        self.assertEqual(
            (self.out / 'llms-guides.txt').read_bytes(),
            (self.out / self.site['guides']['slug'] / 'llms.txt').read_bytes())

    def test_llms_guides_txt_begins_with_the_site_name_and_guides(self):
        first = (self.out / 'llms-guides.txt').read_text(
            encoding='utf-8').splitlines()[0]
        self.assertEqual(first, f'# {self.site["name"]} guides')

    def test_llms_guides_txt_lists_every_guide_with_its_description(self):
        """Splitting the index should preserve the guide selection information,
        rather than meet the size budget by silently dropping descriptions."""
        lines = (self.out / 'llms-guides.txt').read_text(
            encoding='utf-8').splitlines()
        paths = sorted(ROOT.glob('pages/guides/*/page.toml'))
        self.assertTrue(paths)
        for path in paths:
            page = buildmod.sitelib.load_page(path, self.site, ROOT / 'pages')
            heading = buildmod.sitelib.to_text(page['heading'])
            description = buildmod.sitelib.to_text(page['description'])
            with self.subTest(guide=page['slug']):
                self.assertIn(f'- [{heading}]({page["url"]}): {description}', lines)

    def test_llms_indexes_carry_no_markup(self):
        """It is built from config written as HTML fragments, and it is not
        HTML. An &mdash; or a <code> that survives into it is a value that
        skipped site.to_text on the way in."""
        for name in ('llms.txt', 'llms-guides.txt'):
            text = (self.out / name).read_text(encoding='utf-8')
            for leak in ('&mdash;', '&amp;', '&#', '<code>', '<a ', '{{', '{%'):
                with self.subTest(index=name, leak=leak):
                    self.assertNotIn(leak, text)

    def test_llms_txt_and_the_skill_send_an_agent_to_the_same_adapter(self):
        """The index says where the local adapter is and the skill says when
        to use it, so the two have to be talking about one place.

        Both are rendered from `agents.routes`, and this is the guard on that:
        a template that went back to spelling an address out would pass every
        other test and quietly disagree with the config after a rename. The
        last assertion is the sentence this section replaced. The site has no
        CLI and the adapter is one, so "there is no CLI" stopped being a fact
        an agent could act on the day the adapter was published.
        """
        handed = buildmod.agents.routes(self.site)
        adapter = handed['adapter']
        self.assertEqual(adapter['repository'],
                         'https://github.com/A-Box-of-Tools/abox-tools-plugin')
        llms = (self.out / 'llms.txt').read_text(encoding='utf-8')
        section = llms.split('## Agent access', 1)[1].split('\n## ', 1)[0]
        skill = (self.out / handed['skill']['path']).read_text(encoding='utf-8')
        section_links = re.findall(r'\]\(([^)]+)\)', section)
        self.assertEqual(section_links, [
            handed['skill']['url'], adapter['repository'],
            adapter['registry_url'], adapter['skill_listing']])
        self.assertIn(f'`{handed["skill"]["install"]}`', section)
        for address in (adapter['repository'], adapter['registry_url'],
                        adapter['skill_listing']):
            with self.subTest(address=address):
                self.assertIn(f']({address})', skill)
        for text in (section, skill):
            self.assertIn(f'`{adapter["skill_install"]}`', text)
            self.assertIn(f'`{adapter["registry_name"]}`', text)
        for text in (llms, skill):
            self.assertNotIn('CLI or file-upload', text)

    def test_llms_txt_and_the_skill_ask_a_builder_for_the_same_link(self):
        """Both files ask whatever builds a tool on this code to link back,
        in one paragraph written once in [llms].

        It is a request and the licence is not one: docs/licence.md says that
        keeping the MIT notice is the whole condition, so the paragraph has to
        go on calling itself a request, and it has to name the address it asks
        for. It sits directly above the feedback section in both files because
        its last sentence sends the reader to the route below.
        """
        asked = self.site['llms']['building'].strip()
        self.assertIn('request', asked)
        self.assertIn(f'please link {self.site["domain"]},', asked)
        heading = f'## Building on {self.site["name"]}\n'
        skill_path = buildmod.agents.routes(self.site)['skill']['path']
        for name in ('llms.txt', skill_path):
            with self.subTest(file=name):
                text = (self.out / name).read_text(encoding='utf-8')
                self.assertIn(heading, text)
                body, _, after = text.split(heading, 1)[1].partition('\n## ')
                self.assertEqual(body.strip(), asked)
                self.assertTrue(after.startswith('Feedback and contributions\n'))

    def test_llms_txt_offers_exactly_the_languages_the_sitemap_does(self):
        """The same rule as the sitemap and the hreflang tags, and for the same
        reason: a language whose hub is still half English should not be handed
        to something that will quote it."""
        text = (self.out / 'llms.txt').read_text(encoding='utf-8')
        site = buildmod.sitelib.load_toml(ROOT / 'config' / 'site.toml')
        # Only the languages section. A tool's address has the same shape as a
        # language's, so searching the whole file would count `json-formatter` as a
        # language and pass for the wrong reason.
        after = text.split('## Other languages')[1]
        section = after.split('\n## ')[0]
        listed = set(re.findall(re.escape(site['domain']) + r'([^/)]+)/\)', section))
        for locale in self.locales:
            if locale['is_base']:
                continue
            offered = locale['lang'] in listed
            with self.subTest(lang=locale['lang']):
                self.assertEqual(offered, locale['lang'] in self.advertised)

    # -- the advertising --------------------------------------------------
    #
    # AdSense is asked for from analytics.js, in the branch that runs when the
    # visit is one worth counting, and never by a <script> tag in the markup.
    # A tag in the head fires on every load there is, and this site's own QA
    # suite opens every page against production several times a day: an ad
    # requested by a runner that could never see one is invalid traffic
    # against this site's own account, which is how an approved account gets
    # disabled. Putting the tag back is a one-line change that reads as
    # harmless, and nothing else here would notice it.

    def test_no_page_asks_for_ads_from_its_markup(self):
        for name in self.written:
            if not name.endswith('.html'):
                continue
            with self.subTest(page=name):
                page = (self.out / name).read_text(encoding='utf-8')
                # The bare host is in the Content-Security-Policy on every one
                # of these pages and belongs there; the path is what only a
                # request for the script has.
                self.assertNotIn('pagead2.googlesyndication.com/pagead/js', page)

    def test_the_ad_script_is_asked_for_only_when_the_visit_is_counted(self):
        """The request and the decision to count it sit in one file on purpose.

        Split across two they would be two statements of one rule to keep in
        step, and the one that drifted would be the one nobody could see."""
        script = (self.out / self.a_tool() / 'analytics.js').read_text(encoding='utf-8')
        self.assertIn('var notAVisit = navigator.webdriver ||', script)
        self.assertIn('if (!notAVisit) {', script)
        self.assertLess(script.index('if (!notAVisit) {'),
                        script.index('pagead2.googlesyndication.com/pagead/js'))

    # -- the donate link --------------------------------------------------
    #
    # It used to be the service's own snippet: a classic script in the header
    # that drew the button with document.writeln, so it could not be deferred,
    # and every tool waited on a third party before it could appear. Pasting a
    # provider's snippet back is a one-line change that reads as harmless, and
    # the page would still work, only slower, so nothing else here would notice.

    def test_no_page_makes_the_parser_wait_for_another_host(self):
        blocking = re.compile(
            r'<script\b(?![^>]*\b(?:async|defer)\b)[^>]*\bsrc="(?:https?:)?//[^"]*"')
        for name in self.written:
            if not name.endswith('.html'):
                continue
            with self.subTest(page=name):
                page = (self.out / name).read_text(encoding='utf-8')
                self.assertIsNone(blocking.search(page))

    def test_the_donate_button_is_a_link_and_the_policy_opens_nothing_for_it(self):
        page = (self.out / self.a_tool() / 'index.html').read_text(encoding='utf-8')
        slug = self.site['bmc']['slug']
        self.assertIn(f'<a class="bmc-link" href="https://www.buymeacoffee.com/{slug}" '
                      'target="_blank" rel="noopener noreferrer">', page)
        policy = re.search(r'<meta http-equiv="Content-Security-Policy" content="(.*?)">',
                           page, re.S)[1]
        for host in ('buymeacoffee.com', 'fonts.googleapis.com', 'fonts.gstatic.com'):
            self.assertNotIn(host, policy)

    def test_the_404_page_is_written(self):
        self.assertIn('404.html', self.written)
        self.assertTrue((self.out / '404.html').is_file())

    def test_the_404_page_is_not_in_the_sitemap(self):
        """It has no address of its own to list.

        Inviting a crawler to index it would be inviting it to serve "not
        found" in place of a real page."""
        sitemap = (self.out / 'sitemap.xml').read_text(encoding='utf-8')
        self.assertNotIn('404', sitemap)

    def test_the_404_page_says_404_where_it_will_be_read(self):
        """The number is the one word there that every visitor can read.

        This is one English file answering for every language, so a reader of
        none of its sentences has only this to say the address failed. The
        heading is where a screen reader lands, and the title is what a tab
        shows."""
        page = (self.out / '404.html').read_text(encoding='utf-8')
        self.assertRegex(page, r'<title>404\b')
        self.assertRegex(page, r'(?s)<h1>\s*<span class="not-found-code">404</span>')

    def test_the_404_page_asks_not_to_be_indexed(self):
        page = (self.out / '404.html').read_text(encoding='utf-8')
        self.assertIn('noindex', page)
        self.assertNotIn('rel="canonical"', page)

    def test_the_404_page_carries_no_advertising(self):
        # Google asks that ads not be placed on error pages, and an advert on
        # top of "we could not find that" is a poor way to meet somebody.
        page = (self.out / '404.html').read_text(encoding='utf-8')
        self.assertNotIn('adsbygoogle', page)
        self.assertNotIn('pagead2.googlesyndication.com/pagead/js', page)

    def test_every_url_on_the_404_page_is_root_absolute(self):
        """It is served at whatever address was asked for.

        A visitor who mistypes /compress-imag/ gets this file while the browser
        still believes it is in a folder of that name, so a relative link would
        resolve against a folder that does not exist and the page would arrive
        unstyled."""
        page = (self.out / '404.html').read_text(encoding='utf-8')
        for attribute in ('href', 'src'):
            for match in re.finditer(attribute + r'="([^"]+)"', page):
                url = match.group(1)
                if url.startswith(('http://', 'https://', 'data:', '#', 'mailto:')):
                    continue
                with self.subTest(url=url):
                    self.assertTrue(url.startswith('/'), f'{attribute}="{url}" is relative')

    def test_the_404_page_links_every_tool(self):
        page = (self.out / '404.html').read_text(encoding='utf-8')
        for path in ROOT.glob('tools/*/tool.toml'):
            with self.subTest(tool=path.parent.name):
                self.assertIn(f'/{path.parent.name}/', page)

    def test_every_guide_in_the_repository_got_a_page(self):
        slugs = sorted(p.parent.name for p in ROOT.glob('pages/guides/*/page.toml'))
        self.assertTrue(slugs)
        for slug in slugs:
            with self.subTest(guide=slug):
                self.assertIn(f'guides/{slug}/index.html', self.written)

    def test_the_guides_index_links_every_guide(self):
        index = (self.out / 'guides' / 'index.html').read_text(encoding='utf-8')
        for path in ROOT.glob('pages/guides/*/page.toml'):
            with self.subTest(guide=path.parent.name):
                self.assertIn(f'guides/{path.parent.name}/', index)

    def test_every_page_footer_reaches_the_guides_index(self):
        # The footer is the second navigation, and the index is the one link in
        # it that keeps working however long the list of guides grows.
        #
        # In its OWN language. The index a German page links to is
        # /de/ratgeber/, not /guides/, and a footer that reached across into
        # English would be the one link on the page that changed the language
        # without saying so.
        for locale in self.locales:
            index = locale['slugs'].get('guides', 'guides')
            wanted = re.compile(r'href="(\.\./|\./|/)*' + re.escape(index) + '/"')
            for name in self.written:
                if not name.endswith('.html') or not self.belongs(name, locale):
                    continue
                with self.subTest(page=name):
                    self.assertRegex(
                        (self.out / name).read_text(encoding='utf-8'), wanted)

    def belongs(self, name, locale):
        """Whether a written page is a page of this language.

        The 404 is nobody's: it is served for the whole domain and is built in
        English, so it is left out rather than counted against every language
        in turn.
        """
        if name == '404.html':
            return False
        if locale['is_base']:
            return not any(name.startswith(f'{other["lang"]}/')
                           for other in self.locales if not other['is_base'])
        return name.startswith(f'{locale["lang"]}/')

    def test_the_footer_links_the_index_rather_than_every_guide(self):
        """One link, not a column that grows by a line per guide.

        Checked on the privacy page, because it is the one kind of page whose
        own prose links no guide at all - so anything matching here could only
        have come from the footer."""
        names = sorted(p.parent.name for p in ROOT.glob('pages/guides/*/page.toml'))
        self.assertTrue(names)
        legal = (self.out / 'privacy' / 'index.html').read_text(encoding='utf-8')
        for guide in names:
            with self.subTest(guide=guide):
                self.assertNotIn(f'guides/{guide}/', legal)

    def test_a_guide_and_its_tool_link_to_each_other(self):
        """One line - `tool` in the guide's page.toml - makes both halves.

        Checking both directions is the point: written as two settings they
        could disagree about which page is about which, and the way that shows
        up is a tool page pointing at a guide that never mentions it."""
        pages = ROOT.glob('pages/guides/*/page.toml')
        pairs = [(p.parent.name, buildmod.sitelib.load_toml(p).get('tool'))
                 for p in pages]
        pairs = [(guide, tool) for guide, tool in pairs if tool]
        self.assertTrue(pairs)
        for guide, tool in pairs:
            with self.subTest(guide=guide):
                tool_page = (self.out / tool / 'index.html').read_text(encoding='utf-8')
                self.assertIn(f'../guides/{guide}/', tool_page)
                guide_page = (self.out / 'guides' / guide / 'index.html'
                              ).read_text(encoding='utf-8')
                self.assertIn(f'../../{tool}/', guide_page)

    def test_shared_files_are_copied_but_the_css_sources_are_not(self):
        self.assertTrue((self.out / 'robots.txt').is_file())
        self.assertTrue((self.out / 'site.css').is_file())
        # shared/css is an input to the assembled stylesheets, not a file
        # anyone fetches.
        self.assertFalse((self.out / 'css').exists())

    def test_every_file_written_uses_lf(self):
        for path in self.out.rglob('*'):
            if not path.is_file() or path.suffix not in ('.html', '.css', '.js', '.xml'):
                continue
            with self.subTest(file=path.name):
                self.assertNotIn(b'\r\n', path.read_bytes())

    def test_building_twice_gives_the_same_bytes(self):
        """Nothing here depends on the machine, the clock, or directory order.

        That is what makes `python build.py --check` mean anything.
        """
        with tempfile.TemporaryDirectory() as second:
            other = Path(second) / 'dist'
            buildmod.build(other, clean=True, minify_output=False)
            # The comparison below is the first thing to open every one of
            # these ten thousand fresh files - see warm() on what that costs
            # read one at a time.
            warm(other)
            for path in sorted(self.out.rglob('*')):
                if not path.is_file():
                    continue
                name = path.relative_to(self.out)
                with self.subTest(file=name.as_posix()):
                    self.assertEqual(path.read_bytes(),
                                     (other / name).read_bytes())

    # --only and --locale, against the full build this class already has.
    #
    # The whole design of a scoped build rests on one claim: that narrowing
    # what gets WRITTEN changes nothing about what each written page contains.
    # If that fails the flags are worse than useless, because the page somebody
    # previewed and approved is not the page that ships - and the likeliest
    # place for it to fail is the parts of a page that are facts about the other
    # languages, the hreflang set and the switcher, which is why this scopes to
    # a translated language and not only to English.

    def test_a_scoped_build_writes_the_same_bytes_as_a_whole_one(self):
        slug = sorted(path.parent.name
                      for path in (ROOT / 'tools').glob('*/tool.toml'))[0]
        langs = ['en'] + [locale['lang'] for locale in self.locales
                          if not locale['is_base'] and locale['complete']][:1]

        with tempfile.TemporaryDirectory() as tmp:
            scoped = Path(tmp) / 'dist'
            buildmod.build(scoped, clean=True, minify_output=False,
                           only=[slug], langs=langs)
            warm(scoped)

            files = [path for path in sorted(scoped.rglob('*')) if path.is_file()]
            self.assertTrue(files, 'a scoped build wrote nothing at all')
            for path in files:
                name = path.relative_to(scoped)
                with self.subTest(file=name.as_posix()):
                    self.assertEqual(
                        path.read_bytes(), (self.out / name).read_bytes(),
                        f'{name.as_posix()} came out of a scoped build '
                        f'differently from a whole one')

    def test_a_scoped_build_leaves_out_the_pages_that_list_other_pages(self):
        """A sitemap naming pages this run did not write would be a true
        statement about a site that is not in the directory. See "A scoped
        build" in build.py."""
        slug = sorted(path.parent.name
                      for path in (ROOT / 'tools').glob('*/tool.toml'))[0]
        with tempfile.TemporaryDirectory() as tmp:
            scoped = Path(tmp) / 'dist'
            written = buildmod.build(scoped, clean=True, minify_output=False,
                                     only=[slug], langs=['en'])
            self.assertEqual(written, [f'{slug}/index.html'])
            for name in ('index.html', 'index.md', '404.html', 'sitemap.xml', 'llms.txt',
                         'llms-guides.txt', 'offline-generations.json',
                         'guides/llms.txt', 'feed.xml'):
                with self.subTest(file=name):
                    self.assertFalse((scoped / name).exists())


class TheReleaseLinkInABuiltFooter(unittest.TestCase):
    """The deploy's chosen version must survive the actual page render.

    These cases build one English tool, independently of the whole-site
    fixtures and of whichever release tags CI's checkout happens to carry.
    """

    def page(self, release_version=None, local_version='1.2.3'):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'dist'
            with patch.object(buildmod.version, 'release_tag',
                              return_value=local_version) as read_tag:
                buildmod.build(out, clean=True, minify_output=False, jobs=1,
                               only=['compress-image'], langs=['en'],
                               release_version=release_version)
            return (out / 'compress-image' / 'index.html').read_text(
                encoding='utf-8'), read_tag

    def test_the_deploys_version_overrides_the_older_local_release(self):
        source = buildmod.sitelib.load_toml(
            ROOT / 'config' / 'site.toml')['source_url']
        for supplied in ('9.8.7', ' \t9.8.7 \n'):
            with self.subTest(supplied=supplied):
                page, read_tag = self.page(release_version=supplied)
                self.assertIn(f'href="{source}/releases/tag/9.8.7"', page)
                self.assertIn('<bdi>v9.8.7</bdi>', page)
                read_tag.assert_not_called()

    def test_a_build_without_version_tags_omits_the_release_link(self):
        page, read_tag = self.page(local_version='')
        self.assertNotIn('class="footer-release"', page)
        self.assertNotIn('/releases/tag/', page)
        read_tag.assert_called_once_with(buildmod.ROOT)

    def test_an_invalid_override_is_refused(self):
        for supplied in ('v9.8.7', '9.8', '9.8.7/notes'):
            with self.subTest(supplied=supplied):
                with self.assertRaisesRegex(buildmod.sitelib.ConfigError,
                                            'Invalid release version'):
                    self.page(release_version=supplied)


class ScopedBuildRefusals(unittest.TestCase):
    """What --only and --locale do with a name that is not there.

    A typo has to stop the build rather than narrow it to nothing: a run that
    built no pages and reported success would look exactly like a change that
    did not take, and the next thing anybody does is go looking in the wrong
    file. Neither of these needs a build to reach its check, so neither does
    one.
    """

    def scoped(self, **kwargs):
        with tempfile.TemporaryDirectory() as tmp:
            buildmod.build(Path(tmp) / 'dist', minify_output=False, **kwargs)

    def test_an_unknown_tool_is_refused_and_the_real_ones_named(self):
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            self.scoped(only=['trim-vidoe'])
        self.assertIn('trim-vidoe', str(caught.exception))
        self.assertIn('trim-video', str(caught.exception))

    def test_an_unknown_language_is_refused_and_the_real_ones_named(self):
        with self.assertRaises(buildmod.sitelib.ConfigError) as caught:
            self.scoped(langs=['xx'])
        self.assertIn('xx', str(caught.exception))
        self.assertIn('zh', str(caught.exception))

    def test_check_will_not_run_against_a_scoped_build(self):
        """--check diffs against the whole deployed branch, so half a build
        would report every page it did not write as a difference. Refused in
        main() before anything is built, which is what the timing here asserts:
        a temporary directory that stays empty."""
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'dist'
            for scope in (['--only', 'trim-video'], ['--locale', 'zh']):
                with self.subTest(scope=scope[0]):
                    code = buildmod.main(['--out', str(out), '--check'] + scope)
                    self.assertEqual(code, 1)
                    self.assertFalse(out.exists())


class BuildMinified(unittest.TestCase):
    def test_a_minified_build_produces_the_same_file_list(self):
        """The readable build is the reference the minified one is judged
        against - the same check CI runs against the deployed output."""
        plain, _ = site_build(minify=False)
        small, _ = site_build(minify=True)
        self.assertEqual(
            sorted(p.relative_to(plain).as_posix() for p in plain.rglob('*')),
            sorted(p.relative_to(small).as_posix() for p in small.rglob('*')))


class BuildDeployed(unittest.TestCase):
    """The names the outside world knows this site by, in the built output.

    This class exists because of one bug. `gtag` is a function declaration in
    analytics.js, and the build used to rename declarations - so on the live
    site the global was called something else and `window.gtag` was undefined.
    shared/feedback.js looked it up by that name and returned when it found
    nothing, so every answer anybody gave was dropped, in production only. It
    worked perfectly everywhere it was tested and nowhere that mattered.

    Renaming is gone now, which removes the cause. These stay anyway, because
    what they actually assert is not "the mangler left this alone" but "the
    file that gets deployed still publishes the names other people read it by"
    - a global, an event name, three parameter names. A minifier that broke one
    of those would fail in exactly the same silent way.
    """

    @classmethod
    def setUpClass(cls):
        cls.out, _ = site_build(minify=True)

    def test_the_measurement_global_keeps_its_name(self):
        """`gtag` is an interface, not an internal.

        Anything else on the page that measures anything reaches for this by
        name, because that is the name Google's own documentation gives it.
        """
        analytics = (self.out / 'analytics.js').read_text(encoding='utf-8')
        self.assertIn('window.gtag=', analytics.replace(' ', ''))

    def test_the_feedback_event_keeps_every_name_it_is_read_by(self):
        """The event name and its three parameters are strings in a report.

        A parameter name that came out wrong would arrive at Google as a
        dimension nobody had registered, which reports as nothing at all rather
        than as an error.
        """
        feedback = (self.out / 'feedback.js').read_text(encoding='utf-8')
        for name in ('tool_feedback', 'tool_slug', 'verdict', 'reason'):
            with self.subTest(name=name):
                self.assertIn(name, feedback)

    def test_the_answer_is_pushed_to_the_queue_rather_than_through_a_global(self):
        """The fix itself, pinned.

        `dataLayer` is a property and cannot be renamed; a global function
        could be. Reaching for the queue is what made this survive a build that
        renamed declarations, and is worth keeping now that one does not.
        """
        feedback = (self.out / 'feedback.js').read_text(encoding='utf-8')
        self.assertIn('dataLayer', feedback)
        self.assertNotIn('window.gtag', feedback)


if __name__ == '__main__':
    unittest.main()
