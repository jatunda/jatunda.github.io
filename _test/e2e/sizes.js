// The window sizes for page (UI and layout) tests: one standard list, each
// size with its reason. Tests take their sizes from here, never as numbers
// (_test/unit/window-sizes.test.js checks), so layout work keeps testing
// the same windows. A new size goes here with its reason: first look for
// one of the same class.
//
// The page's own boundaries: the sidebar needs a window at least 700px
// wide and 520px tall (below that, the compact top bar); cards under 44px
// on their short side make the page scroll; where even that leaves too
// little room (Complete the Card under about 300px tall, a Spread on the
// very short windows below), the board grows (spec "Card layout").

// A size, with its reason as `why` (not enumerable, so the object passes
// as a Playwright viewport as it is).
const size = (width, height, why) => Object.defineProperty({ width, height }, "why", { value: why });

const SIZES = {
  // Phones held upright: the compact top bar, cards in 3 columns.
  phoneSmall: size(320, 480, "the smallest phone (iPhone SE 1st gen): Set or No Set (Medium, Hard), Complete the Card and Full Game scroll, the rest fit (Set or No Set, Easy, with 53px cards since the status line went); Full Game's board grows at 21 cards so they keep 44px, and the page follows No Set (QA: a shrinking table left scroll mode)"),
  phoneNarrow: size(360, 740, "the common Android width, the narrowest common phone: no sideways scroll, tap targets of 44px"),
  phoneShort: size(375, 667, "iPhone SE 2nd/3rd gen, the shortest common phone: Complete the Card fits without scrolling (QA: its board scrolled inside)"),
  phone: size(375, 740, "the everyday phone: 3 columns, the compact top bar, Full Game planned for 18 cards"),
  phoneTall: size(390, 844, "iPhone 12 to 15: a tall phone; the rotation from landscapeWide during Game over (QA: cards ran off the board); the Values game's turn mid Narrow it to 10 (review: its 4 columns scrolled sideways)"),
  // Phones on their side: under 520px tall, so the compact top bar.
  landscapeSmall: size(568, 320, "iPhone SE on its side: most Drills scroll (Find a Set and Set or No Set fit at Easy, with 48px cards); Complete the Card scrolls the page, not the board (QA)"),
  landscapeShort: size(740, 340, "a phone on its side with the browser's bars: the page scrolls, and a new layout keeps the scroll position (QA: Next went off screen)"),
  landscapeAndroid: size(640, 360, "an Android phone on its side: Complete the Card scrolls the page, not the board (QA)"),
  landscape: size(740, 375, "a phone on its side, wider than the sidebar's 700px: still the compact bar (QA: the sidebar showed); Complete the Card scrolls (QA)"),
  landscapeNotch: size(812, 375, "iPhone X to 11 Pro on its side: the compact bar with every control in view (QA: the sidebar showed)"),
  landscapeWide: size(844, 390, "iPhone 12 to 15 on its side: the rotation to phoneTall during Game over (QA: cards ran off the board); the Values game's Narrow it to 10 opened with 4 columns before that turn"),
  // Very short windows: Complete the Card under about 300px tall cannot
  // show the Values, Hint line and buttons at once with 44px Values, nor
  // can most of these show 3 lines of 44px cards with them; the board
  // grows so each Value, card and Next can be scrolled to (spec exception).
  veryShortSmall: size(400, 240, "a very short, narrow window: Complete the Card grows its board (QA: Hint and Next covered the last Values)"),
  veryShort: size(480, 260, "a very short window: Complete the Card grows its board (QA: Values covered); Reveal answer wraps the buttons and the page follows Next (QA)"),
  veryShortWide: size(568, 240, "a very short, wide window: Complete the Card grows its board, the tray left of the Values (QA: Values covered)"),
  veryShortTallest: size(653, 280, "just under 300px tall: Complete the Card still grows its board (QA: Values covered)"),
  tiny: size(280, 400, "narrower than any phone (a split screen): every Drill scrolls at Hard (below it some fit, with 44 to 48px cards); Complete the Card's Value grid outgrows the window; Reveal answer wraps the buttons (QA); the Values game's longest words overflowed Narrow it to 10 and Your 10 (QA)"),
  // Bigger windows.
  smallWindow: size(500, 400, "a small desktop window: Full Game's 21 cards may be under 44px (spec exception)"),
  tablet: size(768, 1024, "iPad upright: the sidebar on a tall window; Full Game growth moves the grid only as far as it must"),
  laptopShort: size(1024, 519, "a laptop with the browser's bars, one pixel under the sidebar's 520px: the compact bar on a wide window; Game over scrolls only for the panel"),
  laptop: size(1280, 720, "a laptop: the sidebar, 3 rows of cards"),
  laptopTall: size(1280, 800, "a taller laptop: landscape cards; Full Game growth moves the grid only as far as it must"),
  desktop: size(1920, 1080, "a desktop monitor: Full Game's new line fits at the same card size"),
};

// Sizes that are the point of a test: an exact boundary, a size pinned by
// measured numbers, or the other end of a resize.
const BOUNDARIES = {
  sidebarSmallest: size(700, 520, "the smallest window with the sidebar (700px wide, 520px tall)"),
  belowSidebarWidth: size(699, 800, "one pixel under the sidebar's 700px on a tall window: the compact bar's Drill select with a mouse"),
  fullGameScrollsAtDeal: size(400, 440, "Full Game scrolls from the deal, planned for 18 cards: its 12 cards would fit at 52px, 18 only at 37px (QA, at 400x480 then: it scrolled only at 18 cards, with 53 x 37 cards); 21 cards stay 44px"),
  fullGameJustFits: size(400, 480, "Full Game has room for 18 cards of 46px, so it does not scroll (it did from the deal until the status line went); 21 cards stay 44px"),
  fullGameFitsAtDeal: size(360, 560, "Full Game has room for 18 cards of 44px, so it does not scroll; 21 cards are then 37px (spec exception)"),
  gameOverResize: size(1000, 519, "a resize from laptopShort during Game over, the page scrolled down: it keeps its scroll position"),
  previousScrolls: size(400, 200, "shorter than any window above: the Previous answer popover's Full Game table of its smallest cards (36px) is taller than the window, so the popover scrolls (ticket 06)"),
};

// Every window the layout sweep plays every Drill and Level at.
const LAYOUT_SWEEP = [...Object.values(SIZES), BOUNDARIES.sidebarSmallest, BOUNDARIES.belowSidebarWidth, BOUNDARIES.fullGameScrollsAtDeal, BOUNDARIES.fullGameJustFits, BOUNDARIES.fullGameFitsAtDeal];
const PHONES = [SIZES.phoneSmall, SIZES.phoneNarrow, SIZES.phoneShort, SIZES.phone, SIZES.phoneTall];
const LANDSCAPE = [SIZES.landscapeSmall, SIZES.landscapeShort, SIZES.landscapeAndroid, SIZES.landscape, SIZES.landscapeNotch, SIZES.landscapeWide];
const VERY_SHORT = [SIZES.veryShortSmall, SIZES.veryShort, SIZES.veryShortWide, SIZES.veryShortTallest, SIZES.tiny];

// "375x740", for test names and evidence files.
const label = (s) => `${s.width}x${s.height}`;

module.exports = { SIZES, BOUNDARIES, LAYOUT_SWEEP, PHONES, LANDSCAPE, VERY_SHORT, label };
