// ==== GRAB THE PAGE ELEMENTS ====
const digitsInput = document.getElementById("digits");
const findButton = document.getElementById("find-button");
const message = document.getElementById("message");
const results = document.getElementById("results");  
const postArea = document.getElementById("post-area");
const stallButton = document.getElementById ("stall-button");
const wallList = document.getElementById("wall-list");

// ==== REMEMBER WHICH NUMBER WAS SEARCHED ====
let searchedNumber = "";

// ==== SHOW THE WALL ====
// ==== SHOW THE WALL ====
async function showWall() {
    const response = await fetch("/wall");
    const posts = await response.json();

    wallList.textContent = "";

    for (let i = 0; i < posts.length; i++) {
        const post = posts[i];
        const item = document.createElement("li");
        item.textContent = post.text;
        item.style.left = post.x + "%";
        item.style.top = post.y + "%";
        item.style.transform = "translate(-" + post.x + "%, -" + post.y + "%) rotate(" + post.angle + "deg)";
        item.style.color = post.color;
        wallList.appendChild(item);
    }
}

//==== ADD THE CHECKED RESULTS TO THE STALL ====
async function stallButtonClicked() {
    const checkboxes = results.querySelectorAll ("input");
    const picked = [];
    for (let i=0; i < checkboxes.length; i++) {
        if (checkboxes[i].checked) {
            picked.push(checkboxes[i].value);
        }
    }

    if (picked.length === 0) {
        message.textContent = "Pick at least one number to post first, silly!";
        return;
    }

    const response = await fetch("/wall", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ number: searchedNumber, texts: picked })
    });

    const result = await response.json();
    if (!response.ok) {
        message.textContent = result.error;
        return;
    }

    if (result.posted.length === 0) {
        message.textContent = "That's already on the stall!";
        return;
    }



    message.textContent = "Added " + result.posted.length + " to the stall!";
    showWall();

}


// ==== ASK THE SERVER FOR WORDS AND SHOW THEM ====
async function findButtonClicked() {
    const number = digitsInput.value;
    
    const response = await fetch("/words", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ number: number })
    });

    const foundWords = await response.json();

    // clear out anything from last time
    results.textContent = "";
    message.textContent = "";
    postArea.hidden = true;

    if (!response.ok) {
        message.textContent = foundWords.error;
        return;
    }

    if (foundWords.length === 0) {
        message.textContent = "No words found for that number! :("; 
        return;
    }

searchedNumber = number;


    for (let i=0; i < foundWords.length; i++) {
        const text = foundWords[i];
      const item = document.createElement("li");
     
     const label = document.createElement ("label");
     const checkbox = document.createElement ("input");
     checkbox.type = "checkbox";
     checkbox.value = text;
     label.appendChild(checkbox);
     label.append(" " + text);
    
     item.appendChild(label);
     results.appendChild (item);
    }
    postArea.hidden = false;
}

// ==== LISTEN FOR CLICKS =====
findButton.addEventListener("click", findButtonClicked);
stallButton.addEventListener("click", stallButtonClicked);

// ===== sHOW THE WALL WHEN THE PAGE LOADS ====
showWall();