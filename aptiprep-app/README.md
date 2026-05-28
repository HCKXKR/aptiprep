# AptiPrep AI — Ultimate NSAT & NSET Prep Workspace

AptiPrep AI is a premium, high-fidelity Single Page Application (SPA) designed to prepare students for the prestigious **Newton School of Technology (NSAT)** and **Scaler School of Technology (NSET)** B.Tech entrance exams. 

It features an interactive **AI Tutor Chatbot Arena** with an incremental Hint Desk scratchpad, a **Tailored Reference Desk**, and a dynamic monthly scoreboard **Calender**.

---

## 🌟 Key Features

1.  **AI Tutor Arena:** An elite concept tutor supporting Advanced Math, Logical Reasoning, and Verbal Proficiency.
2.  **AptiScratchpad Clue Solver:** A slide-out panel loaded with a notepad, custom formulas, and an incremental **Hint Desk** that reveals clues step-by-step.
3.  **Concept-Drill Engine:** Click *"Practice Similar Concept"* on any practice question to immediately drill matching concept problems and lock in learning.
4.  **Target-Exam Syllabus Tailoring:** Selecting **Newton B.Tech NSAT (General)** automatically shapes the workspace to focus *strictly* on math, logic, and English—completely hiding coding panels and cheatsheets.
5.  **Multi-LLM API Router:** Direct, client-side REST integrations with 5 top-tier AI providers, arranged by performance:
    *   🚀 **Groq** (`Llama 3.3 70B Versatile`)
    *   ⚡ **Cerebras** (`Llama 3.1 70B` wafer-scale speeds)
    *   🤖 **Google Gemini** (`Gemini 1.5 Flash`)
    *   🌀 **Mistral AI** (`open-mistral-7b`)
    *   🤗 **Hugging Face** (`Meta-Llama-3-8B-Instruct`)
6.  **Secure Credentials Lock:** API keys are masked (`••••••••`), locked with a **universal master password (`0000`)**, and saved securely in your browser's private local storage.

---

## 🛡️ Git & GitHub Security Measures

To protect your private API keys from being leaked to the public and automatically revoked by provider secret scanners:
1.  All keys are isolated locally inside `./keys.js`.
2.  **`keys.js` is listed in `.gitignore`** so it will **NEVER** be committed or uploaded to your public GitHub repository.
3.  On local development servers, the app automatically pre-fills your keys. On the live site, visitors enter their own keys once in the Settings tab, persisting them securely in their own browser's local storage.

---

## 🚀 How to Deploy to Netlify in 60 Seconds

Because this is a pure client-side web application (HTML5, Vanilla CSS3, ES6 JS), it is **100% compatible with Netlify's free static hosting** with zero configuration required!

### Step 1: Create a GitHub Repository
1.  Initialize a Git repository in your project folder:
    ```bash
    git init
    ```
2.  Add all files (Git will automatically ignore `keys.js`):
    ```bash
    git add .
    git commit -m "Initial commit of Netlify-ready AptiPrep AI"
    ```
3.  Push the repository to your GitHub account:
    ```bash
    git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
    git branch -M main
    git push -u origin main
    ```

### Step 2: Connect to Netlify
1.  Log in to [Netlify](https://www.netlify.com/).
2.  Click **"Add new site"** ➔ **"Import from Git"**.
3.  Select **GitHub** and authorize Netlify.
4.  Choose your `YOUR_REPO_NAME` repository.
5.  **Build Settings:** Leave them completely blank!
    *   *Build Command:* (Leave empty)
    *   *Publish directory:* `.` (or select `aptiprep-app` if it is a subfolder)
6.  Click **"Deploy Site"**!

Netlify will build, assign a subdomain, and deploy your workspace instantly. Any future commits you push to GitHub will automatically trigger a live, instant update on Netlify!

---

## 💻 Local Testing & Execution

To run the application locally in a development environment:
1.  Make sure your local API keys are set in `./keys.js`.
2.  Start a local server in the directory:
    ```bash
    npx http-server .
    ```
3.  Open the local address (e.g. `http://localhost:8080`) in your browser.
4.  Login with an authorized student account:
    *   **Username:** `kirtan01`
    *   **Password:** `kirtan1101`
    *   **Target Exam:** `Newton B.Tech NSAT (General)`
5.  Go to the **API Settings** tab in the sidebar navigation, type **`0000`** to unlock, and verify that your local keys are automatically pre-populated and locked securely!
