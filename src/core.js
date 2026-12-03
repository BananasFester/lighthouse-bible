// Shared core: books, reference parsing and formatting, verse of the day, reading plans.
// Expects a global COUNTS (verses per chapter for each of the 66 books).
const BOOKS = [
  ["GEN","Genesis","Gen",0],["EXO","Exodus","Exod",0],["LEV","Leviticus","Lev",0],["NUM","Numbers","Num",0],["DEU","Deuteronomy","Deut",0],
  ["JOS","Joshua","Josh",1],["JDG","Judges","Judg",1],["RUT","Ruth","Ruth",1],["1SA","1 Samuel","1 Sam",1],["2SA","2 Samuel","2 Sam",1],
  ["1KI","1 Kings","1 Kgs",1],["2KI","2 Kings","2 Kgs",1],["1CH","1 Chronicles","1 Chr",1],["2CH","2 Chronicles","2 Chr",1],["EZR","Ezra","Ezra",1],
  ["NEH","Nehemiah","Neh",1],["EST","Esther","Esth",1],["JOB","Job","Job",2],["PSA","Psalms","Ps",2],["PRO","Proverbs","Prov",2],
  ["ECC","Ecclesiastes","Eccl",2],["SNG","Song of Songs","Song",2],["ISA","Isaiah","Isa",3],["JER","Jeremiah","Jer",3],["LAM","Lamentations","Lam",3],
  ["EZK","Ezekiel","Ezek",3],["DAN","Daniel","Dan",3],["HOS","Hosea","Hos",4],["JOL","Joel","Joel",4],["AMO","Amos","Amos",4],
  ["OBA","Obadiah","Obad",4],["JON","Jonah","Jonah",4],["MIC","Micah","Mic",4],["NAH","Nahum","Nah",4],["HAB","Habakkuk","Hab",4],
  ["ZEP","Zephaniah","Zeph",4],["HAG","Haggai","Hag",4],["ZEC","Zechariah","Zech",4],["MAL","Malachi","Mal",4],
  ["MAT","Matthew","Matt",5],["MRK","Mark","Mark",5],["LUK","Luke","Luke",5],["JHN","John","John",5],["ACT","Acts","Acts",6],
  ["ROM","Romans","Rom",7],["1CO","1 Corinthians","1 Cor",7],["2CO","2 Corinthians","2 Cor",7],["GAL","Galatians","Gal",7],["EPH","Ephesians","Eph",7],
  ["PHP","Philippians","Phil",7],["COL","Colossians","Col",7],["1TH","1 Thessalonians","1 Thess",7],["2TH","2 Thessalonians","2 Thess",7],
  ["1TI","1 Timothy","1 Tim",7],["2TI","2 Timothy","2 Tim",7],["TIT","Titus","Titus",7],["PHM","Philemon","Phlm",7],
  ["HEB","Hebrews","Heb",8],["JAS","James","Jas",8],["1PE","1 Peter","1 Pet",8],["2PE","2 Peter","2 Pet",8],["1JN","1 John","1 John",8],
  ["2JN","2 John","2 John",8],["3JN","3 John","3 John",8],["JUD","Jude","Jude",8],["REV","Revelation","Rev",9]
];
const GROUPS = ["Law","History","Poetry & Wisdom","Major Prophets","Minor Prophets","Gospels","Acts","Paul's Letters","General Letters","Prophecy"];
const BOOK_INDEX = {};
BOOKS.forEach((b, i) => { BOOK_INDEX[b[0]] = i; });

const ALIAS = (() => {
  const m = {};
  const add = (k, i) => { k = k.toLowerCase().replace(/[\s.]/g, ""); if (k && !(k in m)) m[k] = i; };
  BOOKS.forEach((b, i) => { add(b[0], i); add(b[1], i); add(b[2], i); });
  const extra = { psalm:"PSA", pss:"PSA", ps:"PSA", jn:"JHN", jhn:"JHN", mt:"MAT", mk:"MRK", mrk:"MRK", lk:"LUK", lu:"LUK",
    songofsolomon:"SNG", sos:"SNG", canticles:"SNG", song:"SNG", qoheleth:"ECC", eccles:"ECC", revelations:"REV", apocalypse:"REV",
    phil:"PHP", php:"PHP", philem:"PHM", phm:"PHM", jas:"JAS", jm:"JAS", jud:"JUD", jude:"JUD", ezk:"EZK", ezek:"EZK", jl:"JOL",
    am:"AMO", ob:"OBA", jon:"JON", mi:"MIC", na:"NAH", hb:"HAB", zep:"ZEP", hg:"HAG", zc:"ZEC", ml:"MAL", ac:"ACT", ro:"ROM",
    ga:"GAL", ep:"EPH", co:"COL", ti:"TIT", hebr:"HEB", gn:"GEN", ge:"GEN", ex:"EXO", lv:"LEV", nm:"NUM", dt:"DEU", jos:"JOS",
    jg:"JDG", jdgs:"JDG", ru:"RUT", es:"EST", jb:"JOB", pr:"PRO", prv:"PRO", ec:"ECC", is:"ISA", jr:"JER", la:"LAM", dn:"DAN", ho:"HOS" };
  for (const k in extra) add(k, BOOK_INDEX[extra[k]]);
  for (const n of ["1","2","3"]) {
    const map = { sam:"SA", sm:"SA", samuel:"SA", kgs:"KI", ki:"KI", kings:"KI", kin:"KI", chr:"CH", ch:"CH", chron:"CH", chronicles:"CH",
      cor:"CO", co:"CO", corinthians:"CO", thess:"TH", th:"TH", thes:"TH", thessalonians:"TH", tim:"TI", ti:"TI", timothy:"TI",
      pet:"PE", pe:"PE", pt:"PE", peter:"PE", jn:"JN", jhn:"JN", john:"JN", jo:"JN" };
    for (const k in map) { const code = n + map[k]; if (code in BOOK_INDEX) add(n + k, BOOK_INDEX[code]); }
  }
  return m;
})();

function chapterCount(b) { return COUNTS[b].length; }
function verseCount(b, c) { return COUNTS[b][c - 1] || 0; }

function findBook(s) {
  let k = s.toLowerCase().trim()
    .replace(/^(iii|third)\s+/, "3").replace(/^(ii|second)\s+/, "2").replace(/^(i|first)\s+/, "1")
    .replace(/[\s.]/g, "");
  if (!k) return -1;
  if (k in ALIAS) return ALIAS[k];
  if (k.length >= 2) {
    for (let i = 0; i < BOOKS.length; i++) {
      const n = BOOKS[i][1].toLowerCase().replace(/\s/g, "");
      if (n.startsWith(k)) return i;
    }
  }
  return -1;
}

// Parse "JHN 3:16-18; ROM 8" or "1 cor 13:4-7" into segments {b,c1,v1,c2,v2}. Returns null if invalid.
function parseRef(str) {
  if (!str) return null;
  const segs = [];
  let lastBook = -1;
  for (let part of String(str).split(";")) {
    part = part.trim();
    if (!part) continue;
    const m = part.match(/^((?:[1-3]|i{1,3}|first|second|third)?\s*[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.\s]\s*(\d+))?(?:\s*[-\u2013]\s*(\d+)(?:\s*[:.]\s*(\d+))?)?\s*$/i);
    let b, n1, n2, n3, n4;
    if (m) { b = findBook(m[1]); n1 = +m[2]; n2 = m[3] ? +m[3] : null; n3 = m[4] ? +m[4] : null; n4 = m[5] ? +m[5] : null; }
    else {
      const bare = part.match(/^([a-z1-3][a-z .]*)$/i);
      if (!bare) return null;
      b = findBook(bare[1]);
      if (b < 0) return null;
      segs.push({ b, c1: 1, v1: 1, c2: chapterCount(b), v2: verseCount(b, chapterCount(b)) });
      lastBook = b; continue;
    }
    if (b < 0) return null;
    lastBook = b;
    let c1, v1, c2, v2;
    const single = chapterCount(b) === 1;
    if (n2 === null && single && n3 === null) { c1 = c2 = 1; v1 = v2 = n1; }
    else if (n2 === null && single && n3 !== null) { c1 = c2 = 1; v1 = n1; v2 = n3; }
    else if (n2 === null) { c1 = n1; c2 = n3 !== null ? n3 : n1; v1 = 1; v2 = verseCount(b, c2); }
    else if (n3 === null) { c1 = c2 = n1; v1 = v2 = n2; }
    else if (n4 === null) { c1 = c2 = n1; v1 = n2; v2 = n3; }
    else { c1 = n1; v1 = n2; c2 = n3; v2 = n4; }
    if (c1 < 1 || c1 > chapterCount(b) || c2 < c1 || c2 > chapterCount(b)) return null;
    if (v1 < 1 || v1 > verseCount(b, c1) || v2 < 1 || v2 > verseCount(b, c2)) return null;
    if (c1 === c2 && v2 < v1) return null;
    segs.push({ b, c1, v1, c2, v2 });
  }
  return segs.length ? segs : null;
}

function bookName(b, c) { return b === 18 && c ? "Psalm" : BOOKS[b][1]; }
function formatSeg(s, abbr) {
  const name = abbr ? BOOKS[s.b][2] : bookName(s.b, s.c1 === s.c2 ? s.c1 : 0);
  const single = chapterCount(s.b) === 1;
  const whole1 = s.v1 === 1, wholeEnd = s.v2 === verseCount(s.b, s.c2);
  if (single) return name + " " + (s.v1 === s.v2 ? s.v1 : s.v1 + "-" + s.v2);
  if (whole1 && wholeEnd) return name + " " + (s.c1 === s.c2 ? s.c1 : s.c1 + "-" + s.c2);
  if (s.c1 === s.c2) return name + " " + s.c1 + ":" + (s.v1 === s.v2 ? s.v1 : s.v1 + "-" + s.v2);
  return name + " " + s.c1 + ":" + s.v1 + "-" + s.c2 + ":" + s.v2;
}
function formatRef(segs, abbr) {
  if (typeof segs === "string") segs = parseRef(segs);
  if (!segs) return "";
  return segs.map(s => formatSeg(s, abbr)).join("; ");
}
function segVerses(s) {
  let n = 0;
  for (let c = s.c1; c <= s.c2; c++) n += (c === s.c2 ? s.v2 : verseCount(s.b, c)) - (c === s.c1 ? s.v1 : 1) + 1;
  return n;
}

// Verse of the day: a curated list, picked by day of year.
const VOTD = ["JHN 3:16","PSA 23:1","PHP 4:13","JER 29:11","ROM 8:28","PRO 3:5-6","ISA 41:10","PHP 4:6-7","MAT 11:28","JOS 1:9",
  "ROM 12:2","2CO 5:17","GAL 2:20","EPH 2:8-9","HEB 11:1","1JN 1:9","ISA 40:31","PSA 46:1","PSA 46:10","MAT 6:33",
  "ROM 5:8","1PE 5:7","PSA 119:105","LAM 3:22-23","JHN 14:6","JHN 10:10","MAT 5:16","MIC 6:8","2TI 1:7","ROM 15:13",
  "PSA 37:4","PRO 16:3","ISA 26:3","JHN 16:33","COL 3:23","1CO 10:13","PSA 27:1","ZEP 3:17","NUM 6:24-26","PSA 139:14",
  "ROM 10:9","EPH 3:20","2CO 12:9","JAS 1:5","PSA 34:8","PSA 51:10","HEB 4:16","MAT 28:19-20","ACT 1:8","JHN 15:5",
  "GAL 5:22-23","1CO 13:4-5","ROM 6:23","PSA 103:12","ISA 43:2","DEU 31:6","PSA 91:1-2","NAH 1:7","JHN 1:14","JHN 8:12",
  "JHN 11:25","REV 21:4","1TH 5:16-18","HEB 12:1-2","PSA 16:11","PSA 121:1-2","PRO 18:10","ISA 53:5","MAT 22:37-39","EPH 4:32",
  "COL 3:12","1JN 4:19","PSA 145:18","ROM 8:38-39","2CO 4:16-18","PSA 19:14","PSA 30:5","ISA 9:6","LUK 1:37","JHN 13:34-35",
  "PHP 1:6","HEB 13:8","ECC 3:1","PSA 118:24","HAB 3:17-18","PSA 62:1-2","ISA 55:8-9","JER 33:3","ROM 12:12","GAL 6:9",
  "2TI 3:16-17","JAS 4:8","1PE 2:9","REV 3:20","PSA 73:26","PSA 90:12","PRO 4:23","MAT 5:14","LUK 6:31","JHN 14:27",
  "ROM 8:1","1CO 15:57","2CO 9:7","GAL 5:1","EPH 2:10","PHP 2:3-4","COL 3:2","1TH 5:11","TIT 3:5","HEB 10:23",
  "1JN 3:1","PSA 32:8","PSA 40:1-2","ISA 30:21","ISA 12:2","PSA 4:8","PSA 9:1","PSA 18:2","PSA 28:7","PSA 29:11",
  "PSA 31:24","PSA 55:22","PSA 63:1","PSA 84:11","PSA 86:5","PSA 100:4-5","PSA 107:1","PSA 136:1","PSA 143:8","PSA 147:3",
  "PRO 3:9-10","PRO 15:1","PRO 17:17","PRO 22:6","ISA 40:8","ISA 40:29","ISA 54:10","ISA 58:11","JER 17:7-8","JER 31:3",
  "EZK 36:26","MAT 7:7","MAT 19:26","MRK 10:45","LUK 9:23","JHN 6:35","JHN 8:32","JHN 10:27-28","ACT 4:12","ROM 1:16",
  "ROM 5:1","ROM 8:31","ROM 10:17","ROM 13:8","1CO 16:14","2CO 3:17","GAL 3:28","EPH 6:10","PHP 4:19","COL 1:17",
  "2TH 3:3","1TI 4:12","2TI 2:15","HEB 13:5","JAS 1:17","1PE 1:3","1PE 3:15","1JN 4:10","1JN 5:14","JUD 1:24-25"];

// The Bible story path for kids: the big stories in order, each with a question to wonder about and a short prayer.
const STORIES = [
  { id: "creation", t: "God Makes Everything", ref: "GEN 1:1-31", tease: "In the beginning there was only God. Then he spoke, and the whole world came to be.", q: "What is your favorite thing God made? Why do you think he made it?", pray: "Thank you, God, for making the world, and for making me.", key: "GEN 1:1", quiz: [["What did God make on the first day?", "Light", "Animals", "The moon"], ["What did God say about everything he made?", "It was very good", "It was too big", "It was not finished"]] },
  { id: "garden", t: "A Sad Choice in the Garden", ref: "GEN 3:1-15", tease: "Adam and Eve listened to the wrong voice. But God still came looking for them.", q: "Why do you think God came looking for Adam and Eve after they disobeyed?", pray: "Dear God, thank you that you never stop looking for me, even when I do wrong.", key: "GEN 3:9", quiz: [["Who tricked Eve?", "The serpent", "A lion", "An angel"], ["What did Adam and Eve do when they heard God coming?", "They hid", "They ran to him", "They sang a song"]] },
  { id: "noah", t: "Noah Builds a Big Boat", ref: "GEN 6:9-22", tease: "God asked Noah to build a giant boat, and Noah did everything God said.", q: "Noah obeyed God even when it was hard. When is it hard for you to obey?", pray: "God, help me to listen to you and do what you say.", key: "GEN 6:22", quiz: [["What did God ask Noah to build?", "A big boat", "A tall tower", "A new house"], ["What went into the boat with Noah’s family?", "Two of every kind of animal", "Only fish", "Nothing at all"]] },
  { id: "rainbow", t: "A Rainbow Promise", ref: "GEN 9:8-17", tease: "After the flood, God put a rainbow in the sky as a sign of his promise.", q: "What does a rainbow remind you of now?", pray: "Thank you, God, that you always keep your promises.", key: "GEN 9:13", quiz: [["What sign did God put in the clouds?", "A rainbow", "A star", "A lightning bolt"], ["What did God promise?", "Never to flood the whole earth again", "Never to let it rain again", "To make more animals"]] },
  { id: "abraham", t: "Count the Stars", ref: "GEN 15:1-6", tease: "God took Abraham outside at night and made him an amazing promise.", q: "Can you count all the stars? What does that tell you about God’s promise?", pray: "God, help me to trust you, like Abraham did.", key: "GEN 15:6", quiz: [["What did God tell Abram to count?", "The stars", "His sheep", "The trees"], ["What did Abram do when God made his promise?", "He believed God", "He laughed and walked away", "He fell asleep"]] },
  { id: "isaac", t: "A Baby Named Laughter", ref: "GEN 21:1-7", tease: "Sarah was very old, but God gave her a baby boy, just as he promised.", q: "Why do you think Sarah laughed? What makes you laugh with joy?", pray: "Thank you, God, that nothing is too hard for you.", key: "GEN 21:6", quiz: [["What was the baby’s name?", "Isaac", "Moses", "David"], ["How old was Abraham when Isaac was born?", "100 years old", "10 years old", "50 years old"]] },
  { id: "joseph", t: "Joseph and His Brothers", ref: "GEN 37:3-28", tease: "Joseph’s brothers were jealous of him and did something very unkind.", q: "How do you think Joseph felt? Have you ever felt left out?", pray: "Dear God, when I feel jealous, help me to be kind instead.", key: "GEN 37:3", quiz: [["What special gift did Jacob give Joseph?", "A colorful robe", "A golden crown", "A new sword"], ["What did Joseph’s brothers do to him?", "Sold him to traders", "Made him their king", "Threw him a party"]] },
  { id: "joseph-forgives", t: "Joseph Forgives", ref: "GEN 45:1-15", tease: "Years later, Joseph met his brothers again. Would he be angry, or would he forgive?", q: "Joseph forgave the people who hurt him. Is there someone you need to forgive?", pray: "God, you forgive me. Help me forgive others too.", key: "GEN 45:5", quiz: [["What did Joseph tell his brothers?", "I am Joseph, your brother", "Go away forever", "You will be punished"], ["Why did Joseph say God sent him to Egypt?", "To save lives", "To get rich", "To build a palace"]] },
  { id: "baby-moses", t: "Baby Moses in a Basket", ref: "EXO 2:1-10", tease: "A brave mother hid her baby in a basket by the river, and God kept him safe.", q: "Who helped keep baby Moses safe? Who keeps you safe?", pray: "Thank you, God, for watching over me and the people I love.", key: "EXO 2:10", quiz: [["Where did Moses’ mother put the basket?", "Among the reeds by the river", "Up in a tree", "Inside a cave"], ["Who found baby Moses?", "Pharaoh’s daughter", "A shepherd", "A soldier"]] },
  { id: "burning-bush", t: "The Bush That Did Not Burn Up", ref: "EXO 3:1-12", tease: "Moses saw a bush on fire that did not burn up, and God spoke to him from it.", q: "Moses was afraid he couldn’t do what God asked. What did God promise him?", pray: "God, when I feel small or scared, remind me that you are with me.", key: "EXO 3:12", quiz: [["What was strange about the bush?", "It was on fire but did not burn up", "It could talk by itself", "It was made of gold"], ["What did God tell Moses to take off?", "His sandals", "His hat", "His coat"]] },
  { id: "red-sea", t: "A Path Through the Sea", ref: "EXO 14:15-31", tease: "God’s people were trapped by the sea, so God made a dry path right through it.", q: "What would it be like to walk between walls of water?", pray: "Thank you, God, that you can make a way when I can’t see one.", key: "EXO 14:22", quiz: [["What did Moses stretch out over the sea?", "His hand", "A rope", "A fishing net"], ["How did God’s people cross the sea?", "On dry ground", "By swimming", "On a bridge"]] },
  { id: "manna", t: "Bread from Heaven", ref: "EXO 16:11-21", tease: "In the desert the people were hungry, and every morning God sent food.", q: "What are some ways God gives you what you need each day?", pray: "Thank you, God, for my food and for taking care of me every day.", key: "EXO 16:15", quiz: [["What did God send in the evening?", "Quail", "Fish", "Apples"], ["What happened to the bread people kept until morning?", "It got worms and smelled bad", "It turned to gold", "It grew bigger"]] },
  { id: "jericho", t: "The Walls Come Down", ref: "JOS 6:1-20", tease: "God gave Joshua a strange plan: march, blow trumpets and shout!", q: "Why do you think God chose such an unusual plan?", pray: "God, help me to trust your plans, even when they surprise me.", key: "JOS 6:2", quiz: [["How many days did they march around Jericho?", "Seven days", "One day", "Forty days"], ["What happened when the people shouted?", "The walls fell down", "It started to rain", "The king ran away"]] },
  { id: "samuel", t: "God Calls Samuel", ref: "1SA 3:1-10", tease: "One night a boy named Samuel heard a voice calling his name.", q: "Samuel said, ‘Speak, for your servant is listening.’ How can you listen to God?", pray: "Speak to me, God. I am listening.", key: "1SA 3:10", quiz: [["Who did Samuel think was calling him?", "Eli", "His mother", "A friend"], ["What did Samuel say to God?", "Speak, for your servant is listening", "I am too busy", "Please be quiet"]] },
  { id: "david-goliath", t: "David and the Giant", ref: "1SA 17:32-50", tease: "Everyone was afraid of the giant Goliath, except a shepherd boy named David.", q: "Why was David so brave? What big thing do you need God’s help with?", pray: "God, you are bigger than anything I’m afraid of.", key: "1SA 17:47", quiz: [["What did David use to fight Goliath?", "A sling and a stone", "A big sword", "A bow and arrow"], ["What animals had David fought to protect his sheep?", "A lion and a bear", "A wolf and a fox", "A snake and a camel"]] },
  { id: "shepherd-song", t: "The Lord Is My Shepherd", ref: "PSA 23", tease: "David wrote a song about how God takes care of us like a shepherd cares for sheep.", q: "How is God like a good shepherd to you?", pray: "Thank you, God, for being my shepherd. I am safe with you.", key: "PSA 23:1", quiz: [["In this song, who is our shepherd?", "The Lord", "A king", "A soldier"], ["Where does the shepherd lead us?", "Beside quiet waters", "Along a busy road", "Into a dark cave"]] },
  { id: "elijah", t: "Birds Bring Breakfast", ref: "1KI 17:1-6", tease: "There was no rain and no food, so God sent birds to feed Elijah.", q: "What is the most surprising way God could help someone?", pray: "Thank you, God, that you know just what I need.", key: "1KI 17:6", quiz: [["What birds brought Elijah food?", "Ravens", "Eagles", "Doves"], ["Where did Elijah get water?", "From a brook", "From a well", "From the sea"]] },
  { id: "furnace", t: "Three Friends in the Fire", ref: "DAN 3:16-28", tease: "Three friends would not bow down to a statue, even when the king got very angry.", q: "Who was in the fire with the three friends?", pray: "God, help me to do what is right, even when others don’t.", key: "DAN 3:25", quiz: [["How many men did the king see walking in the fire?", "Four", "Three", "Two"], ["What happened to the three friends?", "The fire did not hurt them", "They got burned", "They ran away"]] },
  { id: "daniel", t: "Daniel and the Lions", ref: "DAN 6:10-23", tease: "Daniel kept praying to God, even when it meant a night with hungry lions.", q: "Daniel prayed three times every day. When do you like to pray?", pray: "God, thank you that I can talk to you any time.", key: "DAN 6:22", quiz: [["How many times a day did Daniel pray?", "Three times", "Once", "Ten times"], ["Who shut the lions’ mouths?", "God’s angel", "The king", "Daniel’s friends"]] },
  { id: "jonah", t: "Jonah Runs Away", ref: "JON 1:1-17", tease: "God gave Jonah a job, but Jonah ran the other way, right into a storm.", q: "Can anyone really run away from God? Why is that good news?", pray: "God, when I want to run away from what’s right, turn me back to you.", key: "JON 1:17", quiz: [["Where did God tell Jonah to go?", "Nineveh", "Egypt", "Bethlehem"], ["What swallowed Jonah?", "A great fish", "A bear", "A giant bird"]] },
  { id: "jesus-born", t: "Jesus Is Born", ref: "LUK 2:1-7", tease: "God’s Son came to earth as a tiny baby, born in a little town called Bethlehem.", q: "Why do you think God’s Son was born in such a humble place?", pray: "Thank you, God, for sending Jesus to us.", key: "LUK 2:7", quiz: [["In what town was Jesus born?", "Bethlehem", "Nazareth", "Rome"], ["Where did Mary lay baby Jesus?", "In a manger", "In a palace bed", "In a boat"]] },
  { id: "shepherds", t: "Angels Tell the Shepherds", ref: "LUK 2:8-20", tease: "On a dark hillside, the sky filled with angels and wonderful news.", q: "What did the shepherds do after they saw Jesus? Who could you tell about him?", pray: "Glory to you, God! Thank you for the good news of Jesus.", key: "LUK 2:11", quiz: [["Who told the shepherds the good news?", "An angel", "A king", "A fisherman"], ["What did the shepherds do after they saw Jesus?", "Told everyone about him", "Kept it a secret", "Went back to sleep"]] },
  { id: "wise-men", t: "Following the Star", ref: "MAT 2:1-12", tease: "Wise men traveled a long way, following a star to find the new king.", q: "The wise men brought gifts to Jesus. What could you give him?", pray: "Jesus, you are my king. I want to give you my heart.", key: "MAT 2:10", quiz: [["What did the wise men follow?", "A star", "A river", "A map"], ["What gifts did they bring?", "Gold, frankincense and myrrh", "Toys and sweets", "Bread and fish"]] },
  { id: "boy-jesus", t: "Jesus in the Temple", ref: "LUK 2:41-52", tease: "When Jesus was twelve, his parents lost him, and found him in God’s house.", q: "What was Jesus doing when his parents found him?", pray: "Jesus, help me to grow wise and to love God’s house.", key: "LUK 2:52", quiz: [["How old was Jesus in this story?", "Twelve", "Five", "Thirty"], ["Where did his parents find him?", "In the temple", "At the market", "By the sea"]] },
  { id: "fishers", t: "Fishing for People", ref: "LUK 5:1-11", tease: "The fishermen caught nothing all night. Then Jesus told them where to drop the nets.", q: "Peter left everything to follow Jesus. What does it mean to follow him?", pray: "Jesus, I want to follow you every day.", key: "LUK 5:10", quiz: [["What happened when they let down the nets?", "They caught so many fish the nets began to break", "They caught one tiny fish", "The nets floated away"], ["What did Peter, James and John do at the end?", "Left everything and followed Jesus", "Went home to sleep", "Sold all the fish"]] },
  { id: "storm", t: "Jesus Calms the Storm", ref: "MRK 4:35-41", tease: "A wild storm hit the boat, and Jesus was asleep. Then he stood up and spoke.", q: "What storms or scary things can you ask Jesus to help with?", pray: "Jesus, even the wind and waves obey you. Please give me your peace.", key: "MRK 4:39", quiz: [["What was Jesus doing when the storm came?", "Sleeping", "Fishing", "Eating"], ["What happened when Jesus spoke to the wind and waves?", "Everything became calm", "The storm got stronger", "It started to snow"]] },
  { id: "loaves", t: "A Lunch That Fed Thousands", ref: "JHN 6:1-14", tease: "A boy shared his small lunch, and Jesus used it to feed a huge crowd.", q: "The boy gave what he had. What do you have that Jesus could use?", pray: "Jesus, I give you what I have. Please use it.", key: "JHN 6:11", quiz: [["What did the boy have?", "Five loaves and two fish", "Ten apples", "A pot of soup"], ["How many baskets of leftovers were there?", "Twelve", "Two", "None"]] },
  { id: "samaritan", t: "The Good Neighbor", ref: "LUK 10:25-37", tease: "Jesus told a story about a hurt man and the one person who stopped to help.", q: "Who is your neighbor? How can you show them love this week?", pray: "God, open my eyes to see people who need help.", key: "LUK 10:37", quiz: [["Who stopped to help the hurt man?", "A Samaritan", "A priest", "Nobody"], ["What did Jesus say at the end?", "Go and do likewise", "Stay away from strangers", "Let someone else help"]] },
  { id: "lost-sheep", t: "The Lost Sheep", ref: "LUK 15:1-7", tease: "A shepherd had a hundred sheep, but he went looking for the one that was lost.", q: "How do you think the lost sheep felt when the shepherd found it?", pray: "Thank you, Jesus, for finding me and carrying me home.", key: "LUK 15:6", quiz: [["How many sheep did the shepherd have?", "One hundred", "Ten", "Two"], ["What did the shepherd do when he found the lost sheep?", "Carried it home on his shoulders", "Scolded it", "Sold it"]] },
  { id: "children", t: "Jesus Loves the Children", ref: "MRK 10:13-16", tease: "The disciples tried to send the children away, but Jesus said, ‘Let them come!’", q: "How does it feel to know Jesus wants you close to him?", pray: "Thank you, Jesus, that you love me and always have time for me.", key: "MRK 10:14", quiz: [["What did the disciples do when people brought children to Jesus?", "Told them to go away", "Gave them snacks", "Sang them songs"], ["What did Jesus do with the children?", "Took them in his arms and blessed them", "Sent them home", "Gave them a test"]] },
  { id: "zacchaeus", t: "Zacchaeus Climbs a Tree", ref: "LUK 19:1-10", tease: "A short man who had cheated people climbed a tree to see Jesus. Jesus saw him too.", q: "How did Zacchaeus change after meeting Jesus?", pray: "Jesus, change my heart to be more like yours.", key: "LUK 19:10", quiz: [["Why did Zacchaeus climb a tree?", "He was too short to see Jesus", "To pick some fruit", "To hide from Jesus"], ["What did Zacchaeus promise to do?", "Give to the poor and pay people back", "Climb more trees", "Leave town"]] },
  { id: "lazarus", t: "Lazarus, Come Out!", ref: "JHN 11:32-44", tease: "Jesus’ friend Lazarus had died, and Jesus cried with his family. Then he did something amazing.", q: "Jesus cried with his friends. What does that tell you about how he cares for you?", pray: "Jesus, thank you that you care when I am sad.", key: "JHN 11:35", quiz: [["How did Jesus feel when he saw his friends crying?", "Very sad, and he wept", "Angry", "Bored"], ["What did Jesus call out at the tomb?", "Lazarus, come out!", "Everyone go home!", "Be quiet!"]] },
  { id: "palm-sunday", t: "Hosanna to the King!", ref: "MAT 21:1-11", tease: "Jesus rode into Jerusalem on a donkey, and the crowds waved branches and cheered.", q: "Why did the people shout ‘Hosanna’? How can you praise Jesus?", pray: "Hosanna, Jesus! You are my king.", key: "MAT 21:9", quiz: [["What animal did Jesus ride into Jerusalem?", "A donkey", "A horse", "A camel"], ["What did the crowd spread on the road?", "Cloaks and branches", "Flowers and toys", "Sand"]] },
  { id: "cross", t: "Jesus Dies on the Cross", ref: "LUK 23:33-46", tease: "Jesus gave his life on the cross, and even there he forgave the people who hurt him.", q: "Why do you think Jesus was willing to die for us?", pray: "Thank you, Jesus, for loving me so much that you gave your life for me.", key: "LUK 23:34", quiz: [["What did Jesus pray for the people who hurt him?", "Father, forgive them", "Punish them", "Make them go away"], ["What did Jesus promise the man on the cross beside him?", "Today you will be with me in Paradise", "You will be a king", "You will be rich"]] },
  { id: "risen", t: "He Is Alive!", ref: "MAT 28:1-10", tease: "On Sunday morning the women went to the tomb, and found it empty. Jesus is risen!", q: "How do you think the women felt when they saw Jesus alive?", pray: "Jesus, you are alive! Thank you that death could not stop you.", key: "MAT 28:6", quiz: [["Who rolled away the stone?", "An angel of the Lord", "The women", "A soldier"], ["What did the angel tell the women?", "He is not here; he has risen!", "He is asleep", "He went on a trip"]] },
  { id: "pentecost", t: "The Holy Spirit Comes", ref: "ACT 2:1-8", tease: "Jesus’ friends were praying together when a sound like a mighty wind filled the house.", q: "God sent his Spirit to help Jesus’ friends. How does the Holy Spirit help us?", pray: "Holy Spirit, please fill me and help me to love like Jesus.", key: "ACT 2:4", quiz: [["What sound filled the house?", "A mighty rushing wind", "Thunder", "Bells"], ["What did the crowd hear the disciples doing?", "Speaking in the crowd’s own languages", "Singing silly songs", "Snoring"]] },
  { id: "jail", t: "Singing in Jail", ref: "ACT 16:22-34", tease: "Paul and Silas were locked in jail, but at midnight they sang to God.", q: "Why would someone sing when things are hard?", pray: "God, help me to praise you even on hard days.", key: "ACT 16:31", quiz: [["What were Paul and Silas doing at midnight?", "Praying and singing hymns", "Sleeping", "Trying to escape"], ["What happened next?", "An earthquake opened the doors", "It started to snow", "The guard fell asleep"]] },
  { id: "new-world", t: "Everything Made New", ref: "REV 21:1-5", tease: "One day God will make everything new, and there will be no more tears.", q: "What do you look forward to most when God makes everything new?", pray: "Thank you, God, that one day you will wipe away every tear.", key: "REV 21:5", quiz: [["What will God wipe away?", "Every tear", "All the stars", "The oceans"], ["What does God say he is making?", "All things new", "A bigger house", "More rules"]] }
];

// The kids' path: stories in units, each with a color for its banner and lamps.
const UNITS = [
  { t: "In the Beginning", c: "#2f9e8f", ids: ["creation", "garden", "noah", "rainbow"] },
  { t: "God’s Promise", c: "#d9822b", ids: ["abraham", "isaac", "joseph", "joseph-forgives"] },
  { t: "Out of Egypt", c: "#c25b4e", ids: ["baby-moses", "burning-bush", "red-sea", "manna", "jericho"] },
  { t: "Listening to God", c: "#3e79b8", ids: ["samuel", "david-goliath", "shepherd-song", "elijah"] },
  { t: "Brave and Faithful", c: "#7a5fc0", ids: ["furnace", "daniel", "jonah"] },
  { t: "Jesus Is Born", c: "#c9922a", ids: ["jesus-born", "shepherds", "wise-men", "boy-jesus"] },
  { t: "Follow Jesus", c: "#2e8b6a", ids: ["fishers", "storm", "loaves", "samaritan", "lost-sheep", "children", "zacchaeus", "lazarus"] },
  { t: "Jesus Saves", c: "#b84a6a", ids: ["palm-sunday", "cross", "risen"] },
  { t: "The Church Begins", c: "#2f6fa8", ids: ["pentecost", "jail", "new-world"] }
];

// Reading plans. kind "chapters": a list of chapter refs split into days by verse count. kind "days": explicit days.
const PLANS = [
  { id: "foundations", title: "Foundations", days: 7, kind: "days", tag: "Start here",
    blurb: "Seven chapters that trace the Bible's big story: creation, covenant, the shepherd, the suffering servant, new birth, life in the Spirit and the new creation.",
    list: ["GEN 1","EXO 20","PSA 23","ISA 53","JHN 3","ROM 8","REV 21"] },
  { id: "john21", title: "The Gospel of John", days: 21, kind: "chapters", tag: "3 weeks",
    blurb: "One chapter a day through the Gospel written ‘so that you may believe that Jesus is the Christ’ (John 20:31).", range: "JHN 1-21" },
  { id: "proverbs31", title: "Proverbs in a Month", days: 31, kind: "chapters", tag: "1 month",
    blurb: "A chapter of practical wisdom for each day of the month. A favorite with families.", range: "PRO 1-31" },
  { id: "psalms50", title: "Psalms in 50 Days", days: 50, kind: "chapters", tag: "7 weeks",
    blurb: "Pray through all 150 psalms: praise, lament, trust and thanks. About three psalms a day.", range: "PSA 1-150" },
  { id: "gospels30", title: "The Four Gospels", days: 30, kind: "chapters", tag: "1 month",
    blurb: "Matthew, Mark, Luke and John in thirty days: the life, death and resurrection of Jesus four times over.", range: "MAT 1-28; MRK 1-16; LUK 1-24; JHN 1-21" },
  { id: "acts28", title: "Acts: The Church Begins", days: 28, kind: "chapters", tag: "4 weeks",
    blurb: "From Jerusalem to Rome: the Spirit poured out, the church scattered and the gospel spreading to the nations.", range: "ACT 1-28" },
  { id: "nt90", title: "New Testament in 90 Days", days: 90, kind: "chapters", tag: "3 months",
    blurb: "All 260 chapters of the New Testament, about three a day.", range: "MAT 1-28; MRK 1-16; LUK 1-24; JHN 1-21; ACT 1-28; ROM 1-16; 1CO 1-16; 2CO 1-13; GAL 1-6; EPH 1-6; PHP 1-4; COL 1-4; 1TH 1-5; 2TH 1-3; 1TI 1-6; 2TI 1-4; TIT 1-3; PHM 1-1; HEB 1-13; JAS 1-5; 1PE 1-5; 2PE 1-3; 1JN 1-5; 2JN 1-1; 3JN 1-1; JUD 1-1; REV 1-22" },
  { id: "bible365", title: "Bible in a Year", days: 365, kind: "chapters", tag: "1 year",
    blurb: "Cover to cover, Genesis to Revelation, in balanced daily portions of about 85 verses.", range: "ALL" }
];

function planChapters(p) {
  const out = [];
  if (p.range === "ALL") { for (let b = 0; b < 66; b++) for (let c = 1; c <= chapterCount(b); c++) out.push([b, c]); return out; }
  for (const part of p.range.split(";")) {
    const m = part.trim().match(/^(\w+) (\d+)-(\d+)$/);
    const b = BOOK_INDEX[m[1]];
    for (let c = +m[2]; c <= +m[3]; c++) out.push([b, c]);
  }
  return out;
}
// Returns an array of days; each day is an array of segment strings like "GEN 1" (whole chapters).
function buildPlan(p) {
  if (p.kind === "days") return p.list.map(r => [r]);
  const chs = planChapters(p);
  const w = chs.map(([b, c]) => verseCount(b, c));
  const total = w.reduce((a, x) => a + x, 0);
  const days = [];
  let i = 0, acc = 0;
  for (let d = 0; d < p.days; d++) {
    const left = p.days - d;
    const target = total * (d + 1) / p.days;
    const day = [];
    while (i < chs.length && (day.length === 0 || (acc + w[i] / 2 <= target && chs.length - i > left - 1))) {
      day.push(chs[i]); acc += w[i]; i++;
      if (chs.length - i < left) break;
    }
    days.push(day);
  }
  while (i < chs.length) { days[days.length - 1].push(chs[i]); i++; }
  return days.map(day => {
    const segs = [];
    for (const [b, c] of day) {
      const last = segs[segs.length - 1];
      if (last && last.b === b && last.c2 === c - 1) last.c2 = c; else segs.push({ b, c1: c, c2: c });
    }
    return segs.map(s => BOOKS[s.b][0] + " " + (s.c1 === s.c2 ? s.c1 : s.c1 + "-" + s.c2));
  });
}
