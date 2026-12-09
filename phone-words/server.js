// ==== LOAD EXPRESS AND THE FILE READER ====   
const express = require("express");
const fs = require("fs");
const mongodb = require("mongodb");

// ==== MAKE THE SERVER ====
const app = express();

// ==== SHARE THE FILES IN THE PUBLIC FOLDER ====
app.use(express.static("public"));

// ==== LET THE SERVER READ JSON ====
app.use(express.json());

// ==== CONNECT TO THE DATABASE ====
const client = new mongodb.MongoClient(process.env.MONGODB_URI);
const wallPosts = client.db("phonewords").collection("wall");
// ==== LOAD THE WORD LIST ====
const wordText = fs.readFileSync("words.txt", "utf-8"); 
const words = wordText.split("\n");

// ==== THE PHONE KEYPAD ====
const keypad = {
    a: "2", b: "2", c: "2",
    d: "3", e: "3", f: "3",
    g: "4", h: "4", i: "4",
    j: "5", k: "5", l: "5",
    m: "6", n: "6", o: "6",
    p: "7", q: "7", r: "7", s: "7",
    t: "8", u: "8", v: "8",
    w: "9", x: "9", y: "9", z: "9"
};

// ==== TURN A WORD INTO DIGITS ====
function wordToDigits(word) {
    let digits = "";
    for (let i=0; i < word.length; i++) {
        const letter = word[i];
        digits = digits + keypad[letter];
    }
    return digits;
}

// ==== BUILD A LOOKUP TABLE: DIGITS -> WORDS ====
const digitsToWords = {};
for (let i=0; i < words.length; i++) {
    const word = words[i];
    if (word.length >= 3 && word.length <= 10) {
        const digits = wordToDigits(word);
        if (digitsToWords[digits] === undefined) {
            digitsToWords[digits] = [];
        }
        digitsToWords[digits].push(word);
    }
}

//==== FIND EVERY WAY TO SPLIT THE DIGITS INTO WORDS AND DIGITS ====
function findCombos (digitsLeft) {
    // nothing left to split: there's exactly one way, an empty combo
    if (digitsLeft === "") {
        return [[]];
    }

    const combos = [];

    // choice 1: keep the first digit as a plain digit
    const firstDigit = digitsLeft[0];
    const restAfterDigit = findCombos (digitsLeft.slice(1));
    for (let i=0; i < restAfterDigit.length; i++) {
        combos.push([firstDigit].concat(restAfterDigit[i]));
    }

    // choice 2: start with a word that fits the first few digits
    for (let length = 3; length <=digitsLeft.length; length++) {
        const chunk = digitsLeft.slice(0, length);
        const matchingWords = digitsToWords[chunk];
        if (matchingWords !== undefined) {
            const restAfterWord = findCombos(digitsLeft.slice(length));
            for (let w=0; w < matchingWords.length; w++) {
                for (let r=0; r < restAfterWord.length; r++) {
                    combos.push([matchingWords[w]].concat(restAfterWord[r]));
                }
            }
        }
    }

    return combos;
}

// ==== COUNT THE WORDS IN A COMBO ====
function countWords(combo) {
    let count = 0;  
    for (let i=0; i < combo.length; i++) {
        if (combo[i].length > 1) {
            count++;
        }
    }
    return count;
}


// ==== COUNT THE LETTERS IN A COMBO ====
function countLetters(combo) {
    let count = 0; 
    for (let i=0; i < combo.length; i++) {
        if (combo[i].length > 1) {
            count = count + combo[i].length;
        }
    }
    return count;
}   

// ==== TURN A COMBO INTO TEXT LIKE 813-HOT-LINE ====
function formatCombo(combo) {
    let text = "";
    for (let i=0; i < combo.length; i++) {
        const piece = combo[i];
        if (piece.length === 1) {
            if (i > 0 && combo[i-1].length > 1) {
                text = text + "-";
            }
            text = text + piece;
        } else {
            if (text !== "") {
                text = text + "-";
            }
            text = text + piece.toUpperCase();      
        }
    }
    return text;
}

// ==== FIND THE BEST MATCHES FOR A NUMBER ====
function findMatches(number) {
    const allCombos = findCombos(number);

    const goodCombos = [];
    for (let i=0; i < allCombos.length; i++) {
        const wordCount = countWords(allCombos[i]);
        if (wordCount >= 1 && wordCount <= 3) {
            goodCombos.push(allCombos[i]);      
        }
    }

    goodCombos.sort(function(a, b) {
        return countLetters(b) - countLetters(a);
    });

    const matches = [];
    for (let i=0; i < goodCombos.length && i < 20; i++) {
        matches.push(formatCombo(goodCombos[i]));
    }
    
    return matches;
}

// ==== ANSWER WORD REQUESTS ====
app.post("/words", function(req, res) {
    const number = req.body.number;
    
    if (!/^[0-9]{10}$/.test(number)) {
        res.status(400).json({ error: "Please enter exactly 10 digits." });
        return;
    }

    res.json(findMatches(number));
});

// ==== NEON COLORS THAT SHOW UP ON THE RED STALL ====
const neonColors = ["#39ff14", "#00f0ff", "#fff200", "#ff70d0", "#ffa62b", "#7df9ff", "#ffffff"];
// ==== IS THIS TEXT ALREADY ON THE WALL? ====
function isOnWall(wall, text) {
    for (let i = 0; i < wall.length; i++){
        if (wall[i].text === text){
            return true;
        }
    }
    return false;
}


//=== SAVE A POST TO THE WALL ====
app.post("/wall", async function(req, res) {
    const number = req.body.number;
    const texts = req.body.texts;

    if (!/^[0-9]{10}$/.test(number)) {
        res.status(400).json({ error: "Please enter exactly 10 digits." });
        return;
    }

    if (!Array.isArray(texts) || texts.length === 0) {
        res.status(400).json({ error: "Pick at least one number to post" });
        return;
    }

    const matches = findMatches(number);
    for (let i = 0; i < texts.length; i++) {
        if (!matches.includes(texts[i])) {
            res.status(400).json({ error: "That doesn't match that number." });
            return;
        }
    }

    const wall = await wallPosts.find().sort({ _id: 1}).toArray();
    const newPosts = [];
    const added = [];
    for (let i = 0; i < texts.length; i++) {
        if (!isOnWall(wall, texts[i])) {
           let y = 0;
            if (wall.length > 0) {
                y = wall[wall.length - 1].y + 4 + Math.floor(Math.random() * 5);
            }
            if (y > 100) {
                y = Math.floor(Math.random() * 10);
            }
            
            let color = neonColors[Math.floor(Math.random() * neonColors.length)];
            while (wall.length > 0 && color === wall[wall.length - 1].color) {
                color = neonColors[Math.floor(Math.random() * neonColors.length)];
            }

            const post = {
                text: texts[i],
                x: Math.floor(Math.random()*101),
                y: y,
                color: color,
                angle: Math.floor(Math.random() * 31) - 15
            };

            wall.push(post);
            newPosts.push(post);
            added.push(texts[i]);

        }
    }
    if (newPosts.length > 0) {
        await wallPosts.insertMany(newPosts);
    }
    res.json({ posted: added });
}
);
// ==== SEND THE WALL ====
app.get("/wall", async function(req, res) {
    const wall = await wallPosts.find().sort({ _id: 1}).toArray();
    res.json(wall);
});

// ==== SET THE PORT ====
const port = process.env.PORT || 3000;

// ==== START THE SERVER ====
app.listen(port, function() {
    console.log("Server is running on port " + port);
});