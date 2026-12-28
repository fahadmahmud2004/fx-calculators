# fx-calculators

**যে সায়েন্টিফিক ক্যালকুলেটর সবাই ব্যাগে নিয়ে ঘোরে, সেটাই এখন ব্রাউজারে।**

fx-991EX, fx-991CW, fx-991ES PLUS আর fx-100MS। প্রতিটা বোতাম আসলটা দেখে আঁকা, কাজও করে আসলটার নিয়মে। একটাই ফাইল, কোনো সার্ভার লাগে না।

[Read in English](README.md)

![চারটা মডেল পাশাপাশি](docs/hero.jpg)

## নিজের পেজে বসাও

```html
<script src="https://cdn.jsdelivr.net/gh/fahadmahmud2004/fx-calculators@1/casio.js" defer></script>
<casio-calc model="991ex" color="black"></casio-calc>
```

এটুকুই। চাইলে [`casio.js`](casio.js) নামিয়ে নিজের সাইটেও রাখতে পারো। সব মডেল আগে দেখে নিতে রিপোটা নামিয়ে `index.html` খোলো, বসানোর কোডও ওখানেই তৈরি হয়ে যায়।

| মডেল | রঙ |
|---|---|
| `991ex` | `black` `blue` `pink` |
| `991cw` | `black` `pink` |
| `991es` | `black` `blue` `pink` `silver` (1st Edition) |
| `100ms` | `black` `classic` (1st Edition) |

মডেল আর রঙ দুটোই দিলে শুধু ওই ক্যালকুলেটর দেখায়। কিছু না দিলে সবগুলো থেকে বেছে নেওয়া যায়। `model="991ex,991cw"` দিলে শুধু ওই দুটো।

## আরও সেটিং

| সেটিং | কাজ |
|---|---|
| `lang="en"` | বোতামের লেখা ইংরেজিতে |
| `width="300"` | মাপ |
| `bar="on"` / `"off"` | ওপরের বোতামগুলো |
| `cover="on"` | কভার পরানো অবস্থায় শুরু |
| `sound="off"` | সাউন্ড বন্ধ |
| `keys="page"` / `"touch"` / `"off"` | কম্পিউটারের কিবোর্ড কখন কাজ করবে |
| `save="নাম"` / `"off"` | মেমোরি মনে রাখা |

ফুল স্ক্রিন: `document.querySelector('casio-calc').full()`

`casio.html` লিংক বা iframe-এর জন্য: `casio.html?model=991cw&color=pink`

## ক্রেডিট ও লাইসেন্স

বানিয়েছে **ফাহাদ মাহমুদ**, [Freaking Waves](https://freakingwaves.com)।

[Apache License 2.0](LICENSE) অনুযায়ী যে কেউ ব্যবহার করতে, বদলাতে আর শেয়ার করতে পারবে। কোডটা অন্যকে দিলে কপিরাইট নোটিশ আর [NOTICE](NOTICE) ফাইলটা রাখতে হবে। ফন্ট আর QR লাইব্রেরির লাইসেন্স [THIRD_PARTY.md](THIRD_PARTY.md)-তে।

CASIO, ClassWiz ও মডেলের নামগুলো CASIO COMPUTER CO., LTD.-এর ট্রেডমার্ক। এটা স্বাধীন একটা প্রজেক্ট, CASIO-র সঙ্গে এর কোনো সম্পর্ক নেই।
