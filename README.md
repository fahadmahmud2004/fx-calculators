# fx-calculators

**The scientific calculators students actually carry, working in the browser.**

fx-991EX, fx-991CW, fx-991ES PLUS and fx-100MS, drawn key by key and set up to work like the real ones. One file, a few lines of HTML, no server.

Made by **Fahad Mahmud**, [Freaking Waves](https://freakingwaves.com). Free for everyone. If it helps you, give the repository a star and [keep the credit line](#credit-and-licence) where you use it.

**[Try it now](https://bro.freakingwaves.com/calculator)**, all four models, on your phone or computer.

[বাংলায় পড়ো](README.bn.md)

![fx-991EX, fx-991CW, fx-991ES PLUS and fx-100MS side by side](docs/hero.jpg)

## Put one on your page

```html
<script src="https://cdn.jsdelivr.net/gh/fahadmahmud2004/fx-calculators@1/casio.js" defer></script>
<casio-calc model="991ex" color="black" lang="en"></casio-calc>
<p>Calculator by <a href="https://github.com/fahadmahmud2004/fx-calculators">Fahad Mahmud, Freaking Waves</a></p>
```

That is the whole setup. The last line is the credit, please leave it visible. You can also download [`casio.js`](casio.js) and host it yourself.

To try every model first, clone the repository and open `index.html`. It shows each calculator live and writes the embed code for you.

## What it does

- **Exact answers.** Fractions, surds and multiples of π stay exact: `sin(45) + √18` gives `7√2/2`, not `4.9497`.
- **Textbook input.** Integrals, sums, roots and fractions are typed the way they are written. The fx-100MS keeps its single line, as it should.
- **Each model follows its own rules.** Menus, setup, key legends and scientific constants differ from model to model.
- **Real key sounds**, cut from a recording of an actual fx-991EX, with vibration on phones that support it.
- **The slide cover**, which you can drag on and off. On the fx-991ES PLUS and fx-100MS you can turn it over and read what is printed inside, such as the numbers of the constants and conversions.
- **Full screen**, so a phone becomes the calculator.
- **Runs offline** once loaded. No account, no tracking, no network calls. Memories are kept in the browser.

![Six displays: an integral, a sum, a surd, a fraction, the main menu and the matrix menu](docs/displays.png)

### Modes

| | fx-991EX | fx-991CW | fx-991ES PLUS | fx-100MS |
|---|:-:|:-:|:-:|:-:|
| Calculate, Complex, Base-N | ✓ | ✓ | ✓ | ✓ |
| Statistics and regression | ✓ | ✓ | ✓ | ✓ |
| Equations | ✓ | ✓ | ✓ | ✓ |
| Matrix, Vector, Table | ✓ | ✓ | ✓ | |
| Distribution, Spreadsheet, Inequality, Ratio | ✓ | ✓ | | |
| Math Box | | ✓ | | |

## Models and colours

### fx-991EX
`model="991ex"` with `color="black"`, `"blue"` or `"pink"`

![fx-991EX in black, blue and pink](docs/fx-991ex.jpg)

### fx-991CW
`model="991cw"` with `color="black"` or `"pink"`

![fx-991CW in black and pink](docs/fx-991cw.jpg)

### fx-991ES PLUS
`model="991es"` with `color="black"`, `"blue"`, `"pink"` or `"silver"` (1st Edition)

![fx-991ES PLUS, three 2nd Edition colours and the silver 1st Edition](docs/fx-991es-plus.jpg)

### fx-100MS
`model="100ms"` with `color="black"` (2nd Edition) or `"classic"` (1st Edition)

![fx-100MS, 2nd and 1st Edition](docs/fx-100ms.jpg)

### Covers

![The slide covers of the four models, with both editions of the fx-991ES PLUS and fx-100MS](docs/covers.jpg)

## Settings

| Attribute | Values | Meaning |
|---|---|---|
| `model` | `991ex` `991cw` `991es` `100ms` | One model, or several with commas. Leave it out to offer all four. |
| `color` | see above | Leave it out to let people choose. |
| `lang` | `bn` (default), `en` | Language of the buttons around the calculator. |
| `width` | `300`, `80%` | Width of the calculator. Normal is 430px. People can change it with the slider in the toolbar's list. |
| `bar` | `on`, `off` | The toolbar above it: calculator and colour, size, cover, sound, vibration, full screen. Off by default when both model and colour are set. |
| `cover` | `on`, `off` | Start with the cover on. |
| `sound` | `on`, `off` | Key sounds. |
| `keys` | `touch` (default), `page`, `off` | When the computer keyboard types into it: after it has been clicked, always, or never. |
| `save` | a name, `off` | Where memories are kept. Two calculators with different names do not share. |

From JavaScript:

```js
const calc = document.querySelector('casio-calc');
calc.full();   // full screen, call it from a click
calc.close();  // back to the page
```

`casio.html` is a ready page for links and iframes. The same settings go in the address: `casio.html?model=991cw&color=pink&lang=en`

### Computer keyboard

| Key | Types | Key | Types |
|---|---|---|---|
| `Enter` | = | `s` `c` `t` | sin, cos, tan |
| `Backspace` | DEL | `l` `n` | log, ln |
| `Esc` | AC | `r` `f` | root, fraction |
| arrows | cursor | `p` `e` `i` | π, e, i |
| `^` | power | `d` | S⇔D |

## Build it yourself

```bash
npm install
npm test
npm run build
```

`test/cw-guide.html` and `test/other-guides.html?991ex`, `?991es`, `?100ms` play the worked examples of CASIO's guides on the calculators in a browser. Open them through a local web server.

The build writes `casio.js` and `casio.html`. It is plain TypeScript with no framework.

| File | Holds |
|---|---|
| `src/num.ts` | Exact numbers: sums of (n/d)·√s·πᵖ next to the 15-digit value |
| `src/eval.ts` | Parser and evaluator, with calculus and matrices |
| `src/tools.ts` | Equation solving, statistics, distributions, Base-N |
| `src/models.ts` | Every key of every model: legends and actions |
| `src/screens.ts`, `src/modes.ts` | Displays, menus and modes |
| `src/skins.ts`, `src/calc.css` | Bodies, covers, keys and display |
| `src/inside.ts` | The print on the inside of the covers |
| `src/mount.ts`, `src/page.css` | The toolbar and full screen |
| `minis.py` | Draws the small pictures in the toolbar again after a look has changed |
| `src/element.ts` | The `<casio-calc>` tag |

Found an answer or a key that differs from the real machine? Open an issue with the model, the keys you pressed and a photo of the real display.

## Credit and licence

Made by **Fahad Mahmud**, [Freaking Waves](https://freakingwaves.com).

Free to use, change and share, also commercially, under the [Apache License 2.0](LICENSE). If you pass it on, in original or changed form, keep the copyright notice and the [NOTICE](NOTICE) file. Removing the author's name from the files, or passing the work off as your own, is not allowed.

When you put it on a website, in an app or in a video, please also show this line where people can see it:

```html
<p>Calculator by <a href="https://github.com/fahadmahmud2004/fx-calculators">Fahad Mahmud, Freaking Waves</a></p>
```

Writing about it? Use the "Cite this repository" button on GitHub.

Fonts and the QR code library have their own licences, in [THIRD_PARTY.md](THIRD_PARTY.md).

CASIO, ClassWiz and the model names are trademarks of CASIO COMPUTER CO., LTD. This is an independent project, not affiliated with, sponsored by or endorsed by CASIO. It contains no CASIO software. Do not rely on it where a wrong answer matters, and check your exam rules: it does not replace an approved calculator.
