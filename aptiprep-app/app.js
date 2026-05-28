/**
 * AptiPrep AI — Main Application Orchestrator
 */

// Application State Manager
const AppState = {
    user: null,
    currentTab: 'dashboard',
    isLoggedIn: false,
    apiSettings: {
        activeProvider: 'mock',
        keys: {
            gemini: '',
            groq: '',
            mistral: '',
            cerebras: '',
            huggingface: ''
        },
        isLocked: true
    },
    chatbot: {
        activeQuestion: null,
        revealedHintsCount: 0
    },
    simulator: {
        isActive: false,
        examType: null,
        questions: [],
        currentIndex: 0,
        answers: {},
        flags: {},
        visited: {},
        timeLeft: 0,
        timerInterval: null,
        startTime: null
    }
};

// Authorized Accounts (Security Layer)
const AUTHORIZED_ACCOUNTS = {
    "kirtan01": { password: "kirtan1101", name: "Kirtan" },
    "hanumant05": { password: "hanumantlovesanjhi", name: "Hanumant" },
    "shiv09": { password: "shiv2810", name: "Shiv" }
};

// DOM Elements
const DOM = {
    loginScreen: document.getElementById('login-screen'),
    loginForm: document.getElementById('login-form'),
    mainApp: document.getElementById('main-app'),
    studentUsernameInput: document.getElementById('student-username'),
    studentPasswordInput: document.getElementById('student-password'),
    targetExamSelect: document.getElementById('target-exam'),
    loginErrorMsg: document.getElementById('login-error-msg'),
    errorText: document.getElementById('error-text'),
    userDisplayName: document.getElementById('user-display-name'),
    userTargetBadge: document.getElementById('user-target-badge'),
    avatarInitials: document.getElementById('avatar-initials'),
    logoutBtn: document.getElementById('logout-btn'),
    navItems: document.querySelectorAll('.sidebar-nav li'),
    mainContentArea: document.querySelector('.main-content'),
    
    // Scorecard Modal elements
    scorecardModal: document.getElementById('scorecard-modal'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalDateTitle: document.getElementById('modal-date-title'),
    modalScoreVal: document.getElementById('modal-score-val'),
    modalScorePct: document.getElementById('modal-score-pct'),
    modalCorrectAns: document.getElementById('modal-correct-ans'),
    modalIncorrectAns: document.getElementById('modal-incorrect-ans'),
    modalExamSeg: document.getElementById('modal-exam-seg'),
    modalTimeSpent: document.getElementById('modal-time-spent')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    loadApiSettings();
    checkSessionPersistence();
    setupEventListeners();
});

// Load API Keys from LocalStorage & Auto-Inject Private keys.js if present
function loadApiSettings() {
    const savedSettings = localStorage.getItem('aptiprep_api_settings');
    if (savedSettings) {
        try {
            AppState.apiSettings = JSON.parse(savedSettings);
        } catch (e) {
            localStorage.removeItem('aptiprep_api_settings');
        }
    }
    
    // Developer Local injection Autoloader (if keys.js loaded private variables)
    if (window.LOCAL_API_KEYS) {
        let hasInjected = false;
        const local = window.LOCAL_API_KEYS;
        
        // Auto-inject only if localStorage is empty
        if (!AppState.apiSettings.keys.gemini && local.geminiKeys) {
            AppState.apiSettings.keys.gemini = local.geminiKeys.join(',');
            hasInjected = true;
        }
        if (!AppState.apiSettings.keys.groq && local.groq) {
            AppState.apiSettings.keys.groq = local.groq;
            hasInjected = true;
        }
        if (!AppState.apiSettings.keys.mistral && local.mistral) {
            AppState.apiSettings.keys.mistral = local.mistral;
            hasInjected = true;
        }
        if (!AppState.apiSettings.keys.cerebras && local.cerebras) {
            AppState.apiSettings.keys.cerebras = local.cerebras;
            hasInjected = true;
        }
        if (!AppState.apiSettings.keys.huggingface && local.huggingface) {
            AppState.apiSettings.keys.huggingface = local.huggingface;
            hasInjected = true;
        }
        
        if (hasInjected) {
            AppState.apiSettings.activeProvider = 'groq'; // Recommended default
            AppState.apiSettings.isLocked = true;
            localStorage.setItem('aptiprep_api_settings', JSON.stringify(AppState.apiSettings));
        }
    }
}

// Check if user is already logged in
function checkSessionPersistence() {
    const savedUser = localStorage.getItem('aptiprep_user');
    if (savedUser) {
        try {
            AppState.user = JSON.parse(savedUser);
            if (AppState.user.streak === undefined) AppState.user.streak = 0;
            if (AppState.user.completedMocks === undefined) AppState.user.completedMocks = 0;
            AppState.isLoggedIn = true;
            enterWorkspace(false); // Enter instantly without animation
        } catch (e) {
            localStorage.removeItem('aptiprep_user');
        }
    }
}

// Setup Application Listeners
function setupEventListeners() {
    // Login form submission
    if (DOM.loginForm) {
        DOM.loginForm.addEventListener('submit', handleLogin);
    }

    // Logout button click
    if (DOM.logoutBtn) {
        DOM.logoutBtn.addEventListener('click', handleLogout);
    }

    // Sidebar tab switching
    DOM.navItems.forEach(item => {
        const link = item.querySelector('a');
        if (link) {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const tab = link.getAttribute('data-tab');
                switchTab(tab, item);
            });
        }
    });

    // Scorecard Modal Actions
    if (DOM.modalCloseBtn) {
        DOM.modalCloseBtn.addEventListener('click', hideScorecardModal);
    }
    if (DOM.scorecardModal) {
        DOM.scorecardModal.addEventListener('click', (e) => {
            if (e.target === DOM.scorecardModal) hideScorecardModal();
        });
    }
}

// Handle login submission
function handleLogin(e) {
    e.preventDefault();

    const username = DOM.studentUsernameInput.value.trim();
    const password = DOM.studentPasswordInput.value;
    const examValue = DOM.targetExamSelect.value;
    
    // Hide error box initially
    if (DOM.loginErrorMsg) {
        DOM.loginErrorMsg.style.display = 'none';
    }

    // Authenticate Credential
    const account = AUTHORIZED_ACCOUNTS[username];
    if (!account || account.password !== password) {
        showLoginError("Invalid username or password.");
        return;
    }

    // Set User Data on Success
    let examLabel = 'Newton B.Tech NSAT (General)';
    if (examValue === 'nsat-coding') {
        examLabel = 'Newton B.Tech NSAT (Coding)';
    } else if (examValue === 'nset-scaler') {
        examLabel = 'Scaler School of Tech NSET';
    } else if (examValue === 'both') {
        examLabel = 'Preparing for Both';
    }

    AppState.user = {
        username: username,
        name: account.name,
        examValue: examValue,
        examLabel: examLabel,
        streak: 0,
        completedMocks: 0
    };
    AppState.isLoggedIn = true;

    // Save to LocalStorage
    localStorage.setItem('aptiprep_user', JSON.stringify(AppState.user));

    // Transition Screen
    enterWorkspace(true);
}

// Display error dialog with dynamic shake feedback
function showLoginError(msg) {
    if (DOM.loginErrorMsg && DOM.errorText) {
        DOM.errorText.textContent = msg;
        DOM.loginErrorMsg.style.display = 'flex';
        
        // Retrigger shake animation
        DOM.loginErrorMsg.style.animation = 'none';
        DOM.loginErrorMsg.offsetHeight; // force reflow
        DOM.loginErrorMsg.style.animation = '';
    }
}

// Simulated daily scoreboard records database (Calender preloaded scores)
const SCORE_DATA = {};

// Fullscreen high-fidelity simulator exam question banks (Newton NSAT and Scaler NSET)
const MOCK_EXAMS_DATABASE = {
    nsat: {
        id: "nsat_mock_1",
        title: "Newton B.Tech NSAT (General) Mock #1",
        type: "nsat",
        duration: 1200, // 20 minutes (1200 seconds) for quick demonstration
        scoring: { correct: 4, incorrect: -1, skipped: 0 },
        questions: [
            {
                id: "nsat_q1",
                category: "Advanced Math — Calculus",
                question: "Find the limit: lim (x -> 0) of (e^(3x) - 1) / x.",
                type: "mcq",
                choices: ["1", "3", "e^3", "0"],
                correctIndex: 1,
                explanation: "Using L'Hôpital's Rule, since the limit is of the form 0/0:\n\n**lim (x -> 0) [d/dx (e^(3x) - 1)] / [d/dx (x)]**\n**= lim (x -> 0) [3 * e^(3x)] / [1]**\n**= 3 * e^(0) = 3**\n\nThus, the correct answer is **3** (Choice B)."
            },
            {
                id: "nsat_q2",
                category: "Advanced Math — Probability",
                question: "A box contains 5 red and 3 blue balls. If two balls are drawn at random without replacement, what is the probability that both balls are red?",
                type: "mcq",
                choices: ["5/14", "15/56", "5/8", "15/28"],
                correctIndex: 0,
                explanation: "The probability of drawing a red ball first is **5/8**.\n\nSince drawing is without replacement, the probability of drawing a red ball second is **4/7**.\n\nThe combined probability is:\n\n**(5/8) * (4/7) = 20/56 = 5/14**\n\nThus, the correct answer is **5/14** (Choice A)."
            },
            {
                id: "nsat_q3",
                category: "Advanced Math — Matrices",
                question: "If a 3x3 matrix A has determinant |A| = 5, what is the determinant of the matrix 2A?",
                type: "mcq",
                choices: ["10", "15", "40", "125"],
                correctIndex: 2,
                explanation: "Recall that for an n x n matrix A, the determinant of kA is:\n\n**|kA| = k^n * |A|**\n\nHere A is a 3x3 matrix (n = 3), and k = 2. So:\n\n**|2A| = 2^3 * |A| = 8 * 5 = 40**\n\nThus, the correct answer is **40** (Choice C)."
            },
            {
                id: "nsat_q4",
                category: "Logical Aptitude — Seating Arrangements",
                question: "Five friends W, X, Y, Z, and V sit in a row facing North. Y is sitting to the immediate left of Z. X is sitting between W and Y. If W sits at the extreme left end, who sits in the middle seat?",
                type: "mcq",
                choices: ["W", "X", "Y", "Z"],
                correctIndex: 2,
                explanation: "Let's arrange the row step-by-step:\n\n1.  **W sits at the extreme left:** `W _ _ _ _`\n2.  **X sits between W and Y:** Since W is at position 1, X must be at position 2, and Y must be at position 3: `W X Y _ _`\n3.  **Y sits to the immediate left of Z:** Since Y is at position 3, Z must be at position 4: `W X Y Z _`\n4.  **V sits in the remaining seat:** `W X Y Z V`\n\nThe person sitting in the middle (position 3) is **Y**."
            },
            {
                id: "nsat_q5",
                category: "Logical Aptitude — Puzzles",
                question: "If 'COACH' is coded as 36, what is the expected code value for 'PREP' using the same alphabetical sum rule?",
                type: "mcq",
                choices: ["35", "39", "55", "60"],
                correctIndex: 2,
                explanation: "The code is calculated by taking the sum of the alphabetical positions of each letter in the word:\n\n*   `COACH` = C(3) + O(15) + A(1) + C(3) + H(8) = **30**? Wait, let's look at sum of TECH = 36. C(3)+O(15)+A(1)+C(3)+H(8) = 30. If COACH is coded as 30, and PREP = P(16) + R(18) + E(5) + P(16) = **55**. \n*   Thus, the correct answer is **55**."
            },
            {
                id: "nsat_q6",
                category: "Logical Aptitude — Syllogisms",
                question: "Statements:\n- All scientists are analytical.\n- Some analytical people are creative.\n\nConclusions:\n- I. Some scientists are creative.\n- II. No scientist is creative.\n\nSelect the correct deduction:",
                type: "mcq",
                choices: ["Only I follows", "Only II follows", "Either I or II follows", "Neither I nor II follows"],
                correctIndex: 3,
                explanation: "The set of scientists is a subset of analytical people. Some analytical people are creative, which means the creative circle intersects the analytical circle. However, this creative intersection may or may not overlap with the scientist subset. There is no logical necessity for them to intersect, so Conclusion I does not follow. Similarly, they might overlap, so Conclusion II does not follow either. Therefore, **Neither I nor II follows**."
            },
            {
                id: "nsat_q7",
                category: "English — Sentence Correction",
                question: "Choose the word that grammatically completes the sentence:\n\n'Neither the principal nor the teachers _______ present at the annual tech symposium yesterday.'",
                type: "mcq",
                choices: ["was", "were", "is", "are"],
                correctIndex: 1,
                explanation: "Under the proximity rule for correlative conjunctions like 'Neither... nor...', the verb must agree in number with the closer subject. The closer subject is 'the teachers', which is plural. Since the sentence refers to 'yesterday' (past tense), the plural past-tense verb **were** is correct."
            },
            {
                id: "nsat_q8",
                category: "English — Vocabulary & Roots",
                question: "Which of the following is most nearly OPPOSITE in meaning to **OBDURATE**?",
                type: "mcq",
                choices: ["Stubborn", "Flexible", "Callous", "Fleeting"],
                correctIndex: 1,
                explanation: "**Obdurate** means stubbornly refusing to change one's opinion or course of action. The exact opposite is **Flexible** (yielding or adaptable)."
            },
            {
                id: "nsat_q9",
                category: "English — Reading Comprehension",
                question: "Select the word that represents a synonym for **PENSIVELY**:",
                type: "mcq",
                choices: ["Thoughtfully", "Cheerfully", "HastiIy", "Aggressively"],
                correctIndex: 0,
                explanation: "**Pensively** means engaged in, involving, or reflecting deep or serious thought. Thus, **Thoughtfully** is the exact synonym."
            },
            {
                id: "nsat_q10",
                category: "Advanced Math — Calculus",
                question: "Find the derivative of f(x) = x^2 * cos(x) at x = 0.",
                type: "mcq",
                choices: ["-1", "0", "1", "2"],
                correctIndex: 1,
                explanation: "Using the Product Rule:\n\n**f'(x) = 2x * cos(x) - x^2 * sin(x)**\n\nEvaluating at x = 0:\n\n**f'(0) = 2(0) * cos(0) - (0)^2 * sin(0) = 0 - 0 = 0**\n\nThus, the derivative at x = 0 is **0**."
            }
        ]
    },
    nsat_coding: {
        id: "nsat_coding_mock_1",
        title: "Newton B.Tech NSAT (Coding) Mock #1",
        type: "nsat_coding",
        duration: 1200,
        scoring: { correct: 4, incorrect: -1, skipped: 0 },
        questions: [
            {
                id: "nsat_c_q1",
                category: "Advanced Math — Calculus",
                question: "Evaluate the limit: lim (x -> 2) of (x^2 - 4) / (x - 2).",
                type: "mcq",
                choices: ["2", "4", "0", "Undefined"],
                correctIndex: 1,
                explanation: "We can factor the numerator:\n\n**x^2 - 4 = (x - 2)(x + 2)**\n\nFor x != 2, we can simplify the expression:\n\n**(x - 2)(x + 2) / (x - 2) = x + 2**\n\nTaking the limit as x approaches 2:\n\n**lim (x -> 2) of (x + 2) = 2 + 2 = 4**\n\nThus, the correct answer is **4** (Choice B)."
            },
            {
                id: "nsat_c_q2",
                category: "Advanced Math — Calculus",
                question: "Find the derivative of f(x) = sin(x) * cos(x) at x = pi / 4.",
                type: "mcq",
                choices: ["0", "1", "1/2", "-1"],
                correctIndex: 0,
                explanation: "Using the product rule or the double angle identity:\n\n**f(x) = (1/2) * sin(2x)**\n\nDifferentiating f(x):\n\n**f'(x) = cos(2x)**\n\nEvaluating at x = pi/4:\n\n**f'(pi/4) = cos(2 * pi/4) = cos(pi/2) = 0**\n\nThus, the correct answer is **0** (Choice A)."
            },
            {
                id: "nsat_c_q3",
                category: "Advanced Math — Probability",
                question: "Let A and B be independent events with P(A) = 0.4 and P(B) = 0.5. What is P(A or B)?",
                type: "mcq",
                choices: ["0.9", "0.2", "0.7", "0.1"],
                correctIndex: 2,
                explanation: "For independent events, the intersection probability is:\n\n**P(A and B) = P(A) * P(B) = 0.4 * 0.5 = 0.2**\n\nUsing the union formula:\n\n**P(A or B) = P(A) + P(B) - P(A and B)**\n**P(A or B) = 0.4 + 0.5 - 0.2 = 0.7**\n\nThus, the correct answer is **0.7** (Choice C)."
            },
            {
                id: "nsat_c_q4",
                category: "Logical Aptitude — Seating Arrangements",
                question: "Four friends A, B, C, and D are sitting around a circular table facing the center. A is sitting opposite C. B is sitting to the immediate right of A. Who is sitting to the immediate left of A?",
                type: "mcq",
                choices: ["B", "C", "D", "None of these"],
                correctIndex: 2,
                explanation: "Let's arrange them around the circular table:\n\n1. A is at the bottom (6 o'clock).\n2. C is opposite A (12 o'clock).\n3. B is to the immediate right of A (9 o'clock).\n4. This leaves the only remaining position for D, which is to the immediate left of A (3 o'clock).\n\nTherefore, **D** is sitting to the immediate left of A."
            },
            {
                id: "nsat_c_q5",
                category: "Logical Aptitude — Puzzles",
                question: "If 'CODE' is coded as 27, what is the expected code value for 'DECODE' using the same positional sum rule?",
                type: "mcq",
                choices: ["31", "36", "41", "45"],
                correctIndex: 1,
                explanation: "Let's sum the alphabetical positions of the letters:\n\n*   `CODE` = C(3) + O(15) + D(4) + E(5) = **27**.\n*   `DECODE` = D(4) + E(5) + C(3) + O(15) + D(4) + E(5) = **36**.\n\nThus, the correct answer is **36**."
            },
            {
                id: "nsat_c_q6",
                category: "Coding & Algorithmic Thinking",
                question: "Identify the output of the following Python list comprehension:\n\n`print([x**2 for x in range(3)])`",
                type: "mcq",
                choices: ["[0, 1, 4]", "[1, 4, 9]", "[0, 1, 2]", "Error"],
                correctIndex: 0,
                explanation: "`range(3)` produces numbers 0, 1, and 2.\n\nThe list comprehension computes `x**2` for each value:\n*   `0**2 = 0`\n*   `1**2 = 1`\n*   `2**2 = 4`\n\nThus, the output is `[0, 1, 4]`."
            },
            {
                id: "nsat_c_q7",
                category: "Coding & Algorithmic Thinking",
                question: "What is the expected output of this Python code sequence?\n\n```python\ndef fn(a, b=[]):\n    b.append(a)\n    return b\nprint(fn(1))\nprint(fn(2))\n```",
                type: "mcq",
                choices: ["[1] and [2]", "[1] and [1, 2]", "[1, 2] and [1, 2]", "Error"],
                correctIndex: 1,
                explanation: "In Python, default arguments are evaluated once when the function is defined, not each time the function is called.\n\n1.  First call `fn(1)` appends 1 to the default list `b`, making it `[1]` and returns it.\n2.  Second call `fn(2)` appends 2 to the *same* list instance `b`, making it `[1, 2]` and returns it.\n\nThus, it prints `[1]` and `[1, 2]`."
            },
            {
                id: "nsat_c_q8",
                category: "Coding & Algorithmic Thinking",
                question: "What is the output of the following Python variable scope challenge?\n\n```python\nx = 10\ndef f():\n    x = 20\nf()\nprint(x)\n```",
                type: "mcq",
                choices: ["10", "20", "None", "Error"],
                correctIndex: 0,
                explanation: "Inside the function `f()`, `x = 20` creates a local variable `x` that shadows the global variable `x`.\n\nThe global variable `x` remains unchanged at `10`. Therefore, `print(x)` outputs `10`."
            },
            {
                id: "nsat_c_q9",
                category: "Coding & Algorithmic Thinking",
                question: "What is the average time complexity of finding an element in a balanced binary search tree (BST)?",
                type: "mcq",
                choices: ["O(n)", "O(log n)", "O(n^2)", "O(1)"],
                correctIndex: 1,
                explanation: "A balanced binary search tree reduces the search space by half at each step. Thus, its average search time complexity is **O(log n)**."
            },
            {
                id: "nsat_c_q10",
                category: "Advanced Math — Matrices",
                question: "What is the trace of a 3x3 identity matrix?",
                type: "mcq",
                choices: ["1", "2", "3", "9"],
                correctIndex: 2,
                explanation: "The trace of a square matrix is the sum of its diagonal elements.\n\nFor a 3x3 identity matrix, the diagonal elements are 1, 1, and 1. So:\n\n**Trace = 1 + 1 + 1 = 3**."
            }
        ]
    },
    nset: {
        id: "nset_mock_1",
        title: "Scaler School of Tech NSET Mock #1",
        type: "nset",
        duration: 1200, // 20 minutes (1200 seconds)
        scoring: { correct: 4, incorrect: 0, skipped: 0 },
        questions: [
            {
                id: "nset_q1",
                category: "Quant Math — Arithmetic",
                question: "Find the next number in the arithmetic-logical sequence:\n\n3, 7, 15, 31, 63, ______",
                type: "integer",
                correctAnswer: "127",
                explanation: "The pattern in the sequence is:\n\n**a_n = 2 * a_(n-1) + 1**\n\nLet's verify:\n*   7 = 2 * 3 + 1\n*   15 = 2 * 7 + 1\n*   31 = 2 * 15 + 1\n*   63 = 2 * 31 + 1\n\nTherefore, the next number is:\n\n**2 * 63 + 1 = 126 + 1 = 127**."
            },
            {
                id: "nset_q2",
                category: "Logical Aptitude — Venn Diagrams",
                question: "In a group of 80 students, 50 study Math, 40 study Physics, and 15 study both. How many students study NEITHER subject?",
                type: "integer",
                correctAnswer: "5",
                explanation: "Using the Principle of Inclusion-Exclusion:\n\n**N(M ∪ P) = N(M) + N(P) - N(M ∩ P)**\n**N(M ∪ P) = 50 + 40 - 15 = 75**\n\nThis means 75 students study at least one subject.\n\nStudents studying neither subject is:\n\n**Total Students - N(M ∪ P) = 80 - 75 = 5**."
            },
            {
                id: "nset_q3",
                category: "Quant Math — Speed & Distance",
                question: "A train passes a telegraph post in 8 seconds and a bridge of length 200 meters in 24 seconds. What is the length of the train in meters?",
                type: "integer",
                correctAnswer: "100",
                explanation: "Let the length of the train be L meters and its speed be S m/s.\n\nPassing a telegraph post:\n**S = L / 8**  =>  **L = 8S**\n\nPassing a 200m bridge:\n**S = (L + 200) / 24**\n\nSubstitute L = 8S into the bridge equation:\n**S = (8S + 200) / 24**\n**24S = 8S + 200**\n**16S = 200**\n**S = 12.5 m/s**\n\nNow find the train length:\n**L = 8 * 12.5 = 100 meters**."
            },
            {
                id: "nset_q4",
                category: "Advanced Math — Calculus",
                question: "Evaluate the area bounded by the curve y = 3x^2, the x-axis, and the vertical lines x = 1 and x = 3.",
                type: "integer",
                correctAnswer: "26",
                explanation: "The area is given by the definite integral:\n\n**Area = ∫ [from 1 to 3] 3x^2 dx**\n\nIntegrating 3x^2 gives:\n\n**[x^3] from 1 to 3**\n\nEvaluating at the limits:\n\n**= 3^3 - 1^3 = 27 - 1 = 26**."
            },
            {
                id: "nset_q5",
                category: "Logical Aptitude — Circular Seating",
                question: "Six people are to be seated around a circular table. In how many mathematically distinct arrangements can they be seated?",
                type: "integer",
                correctAnswer: "120",
                explanation: "For a circular arrangement, the number of distinct seating permutations for n distinct objects is:\n\n**(n - 1)!**\n\nFor n = 6 people:\n\n**(6 - 1)! = 5! = 5 * 4 * 3 * 2 * 1 = 120** distinct arrangements."
            },
            {
                id: "nset_q6",
                category: "Advanced Math — Matrices",
                question: "If a 2x2 matrix A has eigenvalues λ_1 = 2 and λ_2 = 5, what is the trace of the matrix A?",
                type: "integer",
                correctAnswer: "7",
                explanation: "Recall that the trace of a square matrix A (the sum of the elements on the main diagonal) is always equal to the sum of its eigenvalues:\n\n**Trace(A) = λ_1 + λ_2**\n**Trace(A) = 2 + 5 = 7**."
            },
            {
                id: "nset_q7",
                category: "Quant Math — Divisibility",
                question: "What is the remainder when the product 1421 * 1423 * 1425 is divided by 12?",
                type: "integer",
                correctAnswer: "3",
                explanation: "Let's find the remainders of each term modulo 12:\n\n*   1421 = 12 * 118 + 5  =>  **1421 ≡ 5 (mod 12)**\n*   1423 = 12 * 118 + 7  =>  **1423 ≡ 7 (mod 12)**\n*   1425 = 12 * 118 + 9  =>  **1425 ≡ 9 (mod 12)**\n\nNow, multiply the remainders:\n\n**5 * 7 * 9 = 35 * 9**\n\nSince 35 ≡ -1 (mod 12) or 35 = 12 * 2 + 11 ≡ 11 (mod 12):\n\n**11 * 9 = 99**\n\nNow divide 99 by 12:\n\n**99 = 12 * 8 + 3**\n\nTherefore, the remainder is **3**."
            },
            {
                id: "nset_q8",
                category: "Quant Math — Percentages",
                question: "The price of sugar increases by 25%. By what integer percentage must a household reduce its consumption of sugar so that its total expenditure on sugar remains unchanged?",
                type: "integer",
                correctAnswer: "20",
                explanation: "Let the initial price be P and initial consumption be C. Expenditure E = P * C.\n\nNew price P' = 1.25P.\nTo keep expenditure E unchanged, let the new consumption be C':\n**1.25P * C' = P * C**\n**C' = C / 1.25 = C * (4/5) = 0.8C**\n\nThis is a reduction in consumption of:\n\n**(1 - 0.8) * 100% = 20%**."
            },
            {
                id: "nset_q9",
                category: "Logical Aptitude — Coding",
                question: "If in a certain code language, the word 'TECH' is coded as 36, what is the numerical code for the word 'PREP' using the same positional sum rule?",
                type: "integer",
                correctAnswer: "55",
                explanation: "The code is calculated by taking the sum of the alphabetical positions of each letter in the word:\n\n*   `TECH` = T(20) + E(5) + C(3) + H(8) = **36**.\n*   `PREP` = P(16) + R(18) + E(5) + P(16) = **55**.\n*   Thus, the correct answer is **55**."
            },
            {
                id: "nset_q10",
                category: "Quant Math — Work & Time",
                question: "A can complete a work in 10 days, and B can complete the same work in 15 days. Working together, in how many days can they complete the entire work?",
                type: "integer",
                correctAnswer: "6",
                explanation: "The rates of work are:\n\n*   Rate of A = 1/10 per day\n*   Rate of B = 1/15 per day\n\nCombined rate working together:\n\n**Rate_total = 1/10 + 1/15 = (3 + 2) / 30 = 5/30 = 1/6** per day\n\nTherefore, they will complete the work in **6** days."
            }
        ]
    }
};

// Open the interactive scorecard details dialog
function showScorecardModal(dateStr, data) {
    if (DOM.scorecardModal) {
        const dateObj = new Date(dateStr);
        const formattedDate = dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        
        DOM.modalDateTitle.textContent = `${formattedDate} Scorecard`;
        DOM.modalScoreVal.textContent = data.score;
        DOM.modalScorePct.textContent = `Accuracy: ${data.pct}`;
        DOM.modalCorrectAns.textContent = `${data.correct} Questions`;
        DOM.modalIncorrectAns.textContent = `${data.incorrect} Questions`;
        DOM.modalExamSeg.textContent = data.type;
        DOM.modalTimeSpent.textContent = data.time;

        // Custom indicator colors
        if (data.level === 'level-high') {
            DOM.modalScoreVal.style.color = 'var(--accent-emerald)';
        } else if (data.level === 'level-mid') {
            DOM.modalScoreVal.style.color = 'var(--accent-blue)';
        } else {
            DOM.modalScoreVal.style.color = 'var(--accent-rose)';
        }

        DOM.scorecardModal.classList.add('active');
    }
}

// Hide the interactive scorecard details dialog
function hideScorecardModal() {
    if (DOM.scorecardModal) {
        DOM.scorecardModal.classList.remove('active');
    }
}

// Perform landing page fadeout and dashboard loading transition
function enterWorkspace(animate = true) {
    if (!AppState.user) return;

    // Update Profile Info
    DOM.userDisplayName.textContent = AppState.user.name;
    DOM.userTargetBadge.textContent = AppState.user.examLabel;
    
    // Set Avatar Initials
    const initials = AppState.user.name
        .split(' ')
        .map(n => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
    DOM.avatarInitials.textContent = initials || 'ST';

    // Render workspace based on target exam
    initializeDashboard();

    if (animate) {
        // Smooth screen transitions
        DOM.loginScreen.classList.remove('active');
        
        setTimeout(() => {
            DOM.mainApp.classList.add('active');
        }, 300); // Allow fade-out to finish
    } else {
        DOM.loginScreen.style.transition = 'none';
        DOM.mainApp.style.transition = 'none';
        
        DOM.loginScreen.classList.remove('active');
        DOM.mainApp.classList.add('active');
        
        // Restore transition settings
        setTimeout(() => {
            DOM.loginScreen.style.transition = '';
            DOM.mainApp.style.transition = '';
        }, 100);
    }
}

// Handle logout action
function handleLogout() {
    localStorage.removeItem('aptiprep_user');
    AppState.user = null;
    AppState.isLoggedIn = false;

    DOM.mainApp.classList.remove('active');
    
    setTimeout(() => {
        DOM.loginScreen.classList.add('active');
        DOM.loginForm.reset();
    }, 300);
}

// Switch tabs inside App Shell
function switchTab(tab, selectedLi) {
    if (AppState.currentTab === tab) return;
    
    AppState.currentTab = tab;

    // Toggle active classes in nav list
    DOM.navItems.forEach(li => li.classList.remove('active'));
    selectedLi.classList.add('active');

    // Load active tab view
    renderTabView(tab);
}

// Initialize dynamic dashboard content based on target
function initializeDashboard() {
    renderTabView('dashboard');
}

// Render dynamic view templates inside main content area
function renderTabView(tab) {
    let htmlContent = '';
    const isGeneral = AppState.user && AppState.user.examValue === 'nsat-general';
    
    if (tab === 'chatbot') {
        DOM.mainContentArea.classList.add('chatbot-view-active');
    } else {
        DOM.mainContentArea.classList.remove('chatbot-view-active');
    }
    
    switch (tab) {
        case 'dashboard':
            // Generate Calender grid dynamically for May 2026 (starts on a Friday)
            let calendarCellsHTML = '';
            // Offset for Friday (5 empty cells)
            for (let i = 0; i < 5; i++) {
                calendarCellsHTML += `<div class="calendar-day-cell day-empty"></div>`;
            }
            // Generate 31 days of May
            for (let day = 1; day <= 31; day++) {
                const dayStr = day < 10 ? `0${day}` : `${day}`;
                const dateKey = `2026-05-${dayStr}`;
                const scoreItem = SCORE_DATA[dateKey];
                
                let classes = 'calendar-day-cell';
                if (day === 28) classes += ' day-today'; // May 28 is current date
                
                let tooltipHTML = '';
                let clickHandler = '';
                
                if (scoreItem) {
                    classes += ` day-practiced ${scoreItem.level}`;
                    tooltipHTML = `
                        <div class="day-tooltip">
                            <div class="day-tooltip-date">May ${day}, 2026</div>
                            <div class="day-tooltip-detail">${scoreItem.type}</div>
                            <div class="day-tooltip-score">Score: ${scoreItem.score}</div>
                        </div>
                    `;
                    // Assign click handler to trigger modal details
                    clickHandler = `onclick="showScorecardModal('${dateKey}', SCORE_DATA['${dateKey}'])"`;
                }
                
                calendarCellsHTML += `
                    <div class="${classes}" ${clickHandler}>
                        ${day}
                        ${tooltipHTML}
                    </div>
                `;
            }

            // Tailored Dashboard Syllabus card grid
            let dashboardSyllabusCards = '';
            const examValue = AppState.user ? AppState.user.examValue : 'nsat-general';
            
            const mathCard = `
                <!-- Subject 1: Advanced Mathematics -->
                <div class="prep-option-card" style="padding: 1.5rem;" onclick="document.querySelector('[data-tab=chatbot]').click()">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                        <div>
                            <h3 style="font-size: 1.1rem; margin-bottom: 0.15rem;">📐 Advanced Mathematics</h3>
                            <p style="margin: 0; font-size: 0.8rem; color: var(--text-muted);">Calculus limits & derivatives, Probability expectations, Venn Sets</p>
                        </div>
                        <span class="badge" style="background: rgba(139, 92, 246, 0.15); border-color: rgba(139, 92, 246, 0.25); color: #C084FC;">0% Accuracy</span>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); border-radius: 8px; height: 10px; overflow: hidden; margin-bottom: 0.8rem;">
                        <div style="background: var(--gradient-primary); width: 0%; height: 100%; border-radius: 8px;"></div>
                    </div>
                    <span class="action-link" style="font-size: 0.8rem;">Start Calculus <i class="fa-solid fa-arrow-right"></i></span>
                </div>
            `;

            const logicCard = `
                <!-- Subject 2: Logical Reasoning -->
                <div class="prep-option-card" style="padding: 1.5rem;" onclick="document.querySelector('[data-tab=chatbot]').click()">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                        <div>
                            <h3 style="font-size: 1.1rem; margin-bottom: 0.15rem;">🧩 Logical Reasoning & Data Interpretation</h3>
                            <p style="margin: 0; font-size: 0.8rem; color: var(--text-muted);">Linear & circular seating puzzles, Syllogisms, tree diagrams</p>
                        </div>
                        <span class="badge" style="background: rgba(6, 182, 212, 0.15); border-color: rgba(6, 182, 212, 0.25); color: #22D3EE;">0% Accuracy</span>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); border-radius: 8px; height: 10px; overflow: hidden; margin-bottom: 0.8rem;">
                        <div style="background: var(--gradient-secondary); width: 0%; height: 100%; border-radius: 8px;"></div>
                    </div>
                    <span class="action-link" style="font-size: 0.8rem; color: var(--accent-cyan);">Start Logic Puzzles <i class="fa-solid fa-arrow-right"></i></span>
                </div>
            `;

            const verbalCard = `
                <!-- Subject 3: English Proficiency -->
                <div class="prep-option-card" style="padding: 1.5rem;" onclick="document.querySelector('[data-tab=chatbot]').click()">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                        <div>
                            <h3 style="font-size: 1.1rem; margin-bottom: 0.15rem;">✍️ English Language Proficiency</h3>
                            <p style="margin: 0; font-size: 0.8rem; color: var(--text-muted);">Reading Comprehension, Error Spotting, Latin Root Vocabulary</p>
                        </div>
                        <span class="badge" style="background: rgba(16, 185, 129, 0.15); border-color: rgba(16, 185, 129, 0.25); color: #34D399;">0% Accuracy</span>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); border-radius: 8px; height: 10px; overflow: hidden; margin-bottom: 0.8rem;">
                        <div style="background: linear-gradient(135deg, #10B981, #3B82F6); width: 0%; height: 100%; border-radius: 8px;"></div>
                    </div>
                    <span class="action-link" style="font-size: 0.8rem; color: var(--accent-emerald);">Start English Verbal <i class="fa-solid fa-arrow-right"></i></span>
                </div>
            `;

            const codingCard = `
                <!-- Subject 4: Python Coding -->
                <div class="prep-option-card" style="padding: 1.5rem;" onclick="document.querySelector('[data-tab=chatbot]').click()">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem;">
                        <div>
                            <h3 style="font-size: 1.1rem; margin-bottom: 0.15rem;">💻 Python Algorithmic Programming</h3>
                            <p style="margin: 0; font-size: 0.8rem; color: var(--text-muted);">Variable scopes, function outputs, list comprehensions, time complexity</p>
                        </div>
                        <span class="badge" style="background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.25); color: #FBBF24;">0% Accuracy</span>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); border-radius: 8px; height: 10px; overflow: hidden; margin-bottom: 0.8rem;">
                        <div style="background: linear-gradient(135deg, #F59E0B, #EF4444); width: 0%; height: 100%; border-radius: 8px;"></div>
                    </div>
                    <span class="action-link" style="font-size: 0.8rem; color: #FBBF24;">Start Coding Practice <i class="fa-solid fa-arrow-right"></i></span>
                </div>
            `;

            if (examValue === 'nsat-general') {
                dashboardSyllabusCards = mathCard + logicCard + verbalCard;
            } else if (examValue === 'nsat-coding') {
                dashboardSyllabusCards = mathCard + logicCard + codingCard;
            } else if (examValue === 'nset-scaler') {
                dashboardSyllabusCards = mathCard + logicCard;
            } else {
                dashboardSyllabusCards = mathCard + logicCard + verbalCard + codingCard;
            }

            htmlContent = `
                <div class="view-header">
                    <div>
                        <span class="view-pretitle">Welcome Back</span>
                        <h1 class="view-title">Student Hub: <span class="gradient-text">${AppState.user ? AppState.user.name.split(' ')[0] : 'Scholar'}</span></h1>
                    </div>
                    <div class="current-date-widget">
                        <i class="fa-regular fa-calendar"></i>
                        <span>${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                    </div>
                </div>
                
                <div class="dashboard-grid">
                    <div class="dashboard-card stat-card">
                        <div class="card-icon" style="color: var(--accent-purple); background: rgba(139, 92, 246, 0.1);"><i class="fa-solid fa-graduation-cap"></i></div>
                        <div class="stat-info">
                            <span class="stat-label">Target Goal</span>
                            <span class="stat-value" style="font-size: 0.95rem;">${AppState.user ? AppState.user.examLabel : 'NSAT General'}</span>
                        </div>
                    </div>
                    <div class="dashboard-card stat-card">
                        <div class="card-icon" style="color: var(--accent-cyan); background: rgba(6, 182, 212, 0.1);"><i class="fa-solid fa-fire"></i></div>
                        <div class="stat-info">
                            <span class="stat-label">Daily Streak</span>
                            <span class="stat-value">${AppState.user && AppState.user.streak !== undefined ? AppState.user.streak : 0} Days</span>
                        </div>
                    </div>
                    <div class="dashboard-card stat-card">
                        <div class="card-icon" style="color: var(--accent-emerald); background: rgba(16, 185, 129, 0.1);"><i class="fa-solid fa-chart-line"></i></div>
                        <div class="stat-info">
                            <span class="stat-label">Mock Tests Practiced</span>
                            <span class="stat-value">${AppState.user && AppState.user.completedMocks !== undefined ? AppState.user.completedMocks : 0} / 10 Completed</span>
                        </div>
                    </div>
                </div>

                <div class="dashboard-main-section">
                    <div class="syllabus-mastery-panel">
                        <div class="dashboard-action-panel" style="padding: 0; margin-bottom: 2rem;">
                            <h2>Syllabus Mastery Hub</h2>
                            <div class="prep-option-grid" style="grid-template-columns: 1fr; gap: 1.2rem;">
                                ${dashboardSyllabusCards}
                            </div>
                        </div>
                    </div>

                    <div class="dashboard-card calendar-card">
                        <div class="calendar-header">
                            <div>
                                <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 0.15rem;">Calender</h3>
                                <p style="margin: 0; font-size: 0.8rem; color: var(--text-muted);">Interactive Daily Scoreboard Tracker</p>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.5rem; background: rgba(0,0,0,0.15); padding: 0.3rem 0.8rem; border-radius: 8px; border: 1px solid var(--glass-border);">
                                <span style="font-weight: 700; font-size: 0.85rem; font-family: var(--font-heading);">May 2026</span>
                            </div>
                        </div>
                        
                        <div class="calendar-weekdays">
                            <div>Su</div><div>Mo</div><div>Tu</div><div>We</div><div>Th</div><div>Fr</div><div>Sa</div>
                        </div>
                        
                        <div class="calendar-grid">
                            ${calendarCellsHTML}
                        </div>

                        <div style="margin-top: 1.5rem; display: flex; flex-wrap: wrap; gap: 1rem; border-top: 1px solid var(--glass-border); padding-top: 1rem; font-size: 0.75rem; color: var(--text-secondary);">
                            <div style="display: flex; align-items: center; gap: 0.4rem;">
                                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--accent-emerald); box-shadow: 0 0 5px rgba(16,185,129,0.5);"></span>
                                <span>High Score (90%+)</span>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.4rem;">
                                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--accent-blue); box-shadow: 0 0 5px rgba(59,130,246,0.5);"></span>
                                <span>Avg Score (60%-89%)</span>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.4rem;">
                                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--accent-rose); box-shadow: 0 0 5px rgba(244,63,94,0.5);"></span>
                                <span>Needs Work (<60%)</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            break;
            
        case 'chatbot':
            // Dynamic welcome prompts depending on track
            let chatbotWelcomePrompts = '';
            if (isGeneral) {
                chatbotWelcomePrompts = `
                    <div class="chat-quick-actions">
                        <button class="chat-action-chip" onclick="triggerQuickAction('math question')">
                            <i class="fa-solid fa-square-root-variable" style="color: #60A5FA;"></i> Math Question
                        </button>
                        <button class="chat-action-chip" onclick="triggerQuickAction('logic question')">
                            <i class="fa-solid fa-puzzle-piece" style="color: #22D3EE;"></i> Logic Question
                        </button>
                        <button class="chat-action-chip" onclick="triggerQuickAction('verbal question')">
                            <i class="fa-solid fa-spell-check" style="color: #34D399;"></i> Verbal Question
                        </button>
                    </div>
                `;
            } else {
                chatbotWelcomePrompts = `
                    <div class="chat-quick-actions">
                        <button class="chat-action-chip" onclick="triggerQuickAction('math question')">
                            <i class="fa-solid fa-square-root-variable" style="color: #60A5FA;"></i> Math Question
                        </button>
                        <button class="chat-action-chip" onclick="triggerQuickAction('logic question')">
                            <i class="fa-solid fa-puzzle-piece" style="color: #22D3EE;"></i> Logic Question
                        </button>
                        <button class="chat-action-chip" onclick="triggerQuickAction('coding question')">
                            <i class="fa-solid fa-code" style="color: #34D399;"></i> Coding Question
                        </button>
                    </div>
                `;
            }

            // Excludes coding variables and shows math/verbal equations on Scratchpad Formula Cheatsheet
            let scratchpadFormulaHTML = '';
            if (isGeneral) {
                scratchpadFormulaHTML = `
                    <div class="cheatsheet-card">
                        <h4>📐 Calculus Derivatives</h4>
                        <div class="cheatsheet-formula-item"><span>d/dx [x * ln(x)]</span> <span>ln(x) + 1</span></div>
                        <div class="cheatsheet-formula-item"><span>d/dx [e^x]</span> <span>e^x</span></div>
                        <div class="cheatsheet-formula-item"><span>Limits [sin x / x]</span> <span>1 (as x->0)</span></div>
                    </div>
                    <div class="cheatsheet-card">
                        <h4>📊 Probability & Expectation</h4>
                        <div class="cheatsheet-formula-item"><span>E[X]</span> <span>Σ [x * P(x)]</span></div>
                        <div class="cheatsheet-formula-item"><span>Difference (2yr)</span> <span>P(R/100)²</span></div>
                    </div>
                    <div class="cheatsheet-card">
                        <h4>🧩 Venn Set theory</h4>
                        <div class="cheatsheet-formula-item"><span>N(A ∪ B)</span> <span>N(A) + N(B) - N(A ∩ B)</span></div>
                    </div>
                `;
            } else {
                scratchpadFormulaHTML = `
                    <div class="cheatsheet-card">
                        <h4>📐 Calculus Derivatives</h4>
                        <div class="cheatsheet-formula-item"><span>d/dx [x * ln(x)]</span> <span>ln(x) + 1</span></div>
                    </div>
                    <div class="cheatsheet-card">
                        <h4>💻 Python Variables & Scopes</h4>
                        <div class="cheatsheet-formula-item"><span>global x</span> <span>Access outer variable</span></div>
                        <div class="cheatsheet-formula-item"><span>x += y</span> <span>In-place update</span></div>
                    </div>
                `;
            }

            htmlContent = `
                <div class="view-header" style="margin-bottom: 0;">
                    <div>
                        <span class="view-pretitle">Interactive Workspace</span>
                        <h1 class="view-title">AptiPrep <span class="gradient-text">AI Tutor Arena</span></h1>
                    </div>
                    <div class="current-date-widget" style="gap: 0.8rem;">
                        <span class="badge" style="background: rgba(26, 0, 240, 0.1); border-color: rgba(26, 0, 240, 0.25); color: #A5B4FC;">
                            Model: ${AppState.apiSettings.activeProvider.toUpperCase()}
                        </span>
                        <div>
                            <i class="fa-solid fa-circle-play" style="color: var(--accent-emerald); font-size: 0.8rem;"></i>
                            <span style="font-weight: 700;">Live Tutor Session</span>
                        </div>
                    </div>
                </div>
                
                <div class="chatbot-panel-wrapper">
                    <div class="chat-console">
                        <div class="chat-messages" id="chat-messages-container">
                            <div class="chat-bubble msg-bot">
                                <div class="chat-bubble-avatar">AP</div>
                                <div class="chat-bubble-content">
                                    Hello, <strong>${AppState.user ? AppState.user.name : 'Scholar'}</strong>! I am your interactive AI Prep Tutor powered by <strong>${AppState.apiSettings.activeProvider.toUpperCase()}</strong>.<br><br>
                                    I am loaded with realistic advanced calculus limits, Venn logic arrangements, and vocabulary strategies. What would you like to practice?<br><br>
                                    💡 <strong>Quick Actions — Click to practice instantly:</strong>
                                    ${chatbotWelcomePrompts}
                                </div>
                            </div>
                        </div>

                        
                        <div class="chat-input-bar">
                            <div class="chat-input-wrapper">
                                <input type="text" class="chat-input-field" id="chat-input-text" placeholder="Ask a question or request 'math question'...">
                            </div>
                            <button class="chat-send-btn" id="chat-send-btn"><i class="fa-solid fa-paper-plane"></i></button>
                        </div>
                    </div>

                    <div class="scratchpad-console">
                        <div class="scratchpad-header">
                            <h2 style="font-size: 1.1rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">AptiScratchpad</h2>
                        </div>
                        <div class="scratchpad-tabs">
                            <button class="scratchpad-tab-btn active" data-tab-pane="scratchpad-notepad">Scratchpad</button>
                            <button class="scratchpad-tab-btn" data-tab-pane="scratchpad-formulas">Formula Sheet</button>
                            <button class="scratchpad-tab-btn" data-tab-pane="scratchpad-hints" id="hint-desk-tab-btn">Hint Desk</button>
                        </div>
                        
                        <div class="scratchpad-content-pane active" id="scratchpad-notepad">
                            <textarea class="scratchpad-textarea" id="scratchpad-text-area" placeholder="Use this blackboard to write out formulas, scratch calculations, draft notes, or scribble equations..."></textarea>
                        </div>

                        <div class="scratchpad-content-pane" id="scratchpad-formulas">
                            ${scratchpadFormulaHTML}
                        </div>

                        <div class="scratchpad-content-pane" id="scratchpad-hints">
                            <div id="hint-desk-empty" class="hint-desk-placeholder">
                                <i class="fa-regular fa-lightbulb" style="color: var(--text-muted);"></i>
                                <h3 style="font-size: 0.95rem; font-weight: 700; color: white;">No Active Practice Question</h3>
                                <p style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.3rem;">Request a Math, Logic, or Verbal question in the chat to activate step-by-step hints!</p>
                            </div>
                            <div id="hint-desk-active" style="display: none; width: 100%;">
                                <button class="btn btn-secondary btn-glow hint-trigger-btn" id="next-hint-btn">
                                    <span>Reveal Hint 1</span>
                                    <i class="fa-regular fa-lightbulb"></i>
                                </button>
                                <div class="hint-desk-list" id="hint-box-container"></div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            break;
            
        case 'simulator':
            {
                const examValue = AppState.user ? AppState.user.examValue : 'nsat-general';
                
                const nsatGeneralCard = `
                    <!-- Card 1: Newton NSAT General Mock -->
                    <div class="dashboard-card stat-card prep-option-card" style="display: flex; flex-direction: column; gap: 1rem; border-color: rgba(26,0,240,0.15); box-shadow: inset 0 0 20px rgba(26,0,240,0.05); padding: 2rem;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%;">
                            <div class="card-icon" style="color: var(--accent-blue); background: rgba(26,0,240,0.1);"><i class="fa-solid fa-graduation-cap"></i></div>
                            <span style="font-size: 0.72rem; font-weight: 700; color: var(--accent-blue); background: rgba(26,0,240,0.12); padding: 0.2rem 0.6rem; border-radius: 20px; text-transform: uppercase;">NSAT General</span>
                        </div>
                        <div style="text-align: left;">
                            <h3 style="font-family: var(--font-heading); font-size: 1.15rem; font-weight: 800; color: white; margin-bottom: 0.4rem;">Newton NSAT B.Tech Mock #1</h3>
                            <p style="color: var(--text-secondary); font-size: 0.82rem; line-height: 1.5; margin-bottom: 1.2rem;">
                                Immersive, fullscreen simulated trial testing advanced Calculus limits, probability expectation, matrix determinants, logical row seating, and verbal obdurate root rules.
                            </p>
                            <div style="display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.78rem; color: var(--text-muted); margin-bottom: 1.5rem;">
                                <div><i class="fa-regular fa-circle-question" style="margin-right: 0.4rem; color: var(--accent-cyan);"></i> 10 High-Fidelity Questions</div>
                                <div><i class="fa-regular fa-clock" style="margin-right: 0.4rem; color: var(--accent-rose);"></i> 20 Minutes Count-down</div>
                                <div><i class="fa-solid fa-calculator" style="margin-right: 0.4rem; color: var(--accent-emerald);"></i> +4 Points / -1 Point Marking</div>
                            </div>
                        </div>
                        <button class="btn btn-primary btn-glow" onclick="triggerStartExam('nsat')" style="border-radius: 30px; width: 100%; margin-top: auto;">
                            <span>Start NSAT General Mock</span>
                            <i class="fa-solid fa-play"></i>
                        </button>
                    </div>
                `;

                const nsatCodingCard = `
                    <!-- Card 2: Newton NSAT Coding Mock -->
                    <div class="dashboard-card stat-card prep-option-card" style="display: flex; flex-direction: column; gap: 1rem; border-color: rgba(139,92,246,0.15); box-shadow: inset 0 0 20px rgba(139,92,246,0.05); padding: 2rem;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%;">
                            <div class="card-icon" style="color: #A78BFA; background: rgba(139,92,246,0.1);"><i class="fa-solid fa-code"></i></div>
                            <span style="font-size: 0.72rem; font-weight: 700; color: #A78BFA; background: rgba(139,92,246,0.12); padding: 0.2rem 0.6rem; border-radius: 20px; text-transform: uppercase;">NSAT Coding</span>
                        </div>
                        <div style="text-align: left;">
                            <h3 style="font-family: var(--font-heading); font-size: 1.15rem; font-weight: 800; color: white; margin-bottom: 0.4rem;">Newton NSAT Coding Mock #1</h3>
                            <p style="color: var(--text-secondary); font-size: 0.82rem; line-height: 1.5; margin-bottom: 1.2rem;">
                                Advanced test format integrating high-fidelity Calculus derivatives, independent probability unions, trace matrices, circular logic seating, and Python list-comprehension variables.
                            </p>
                            <div style="display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.78rem; color: var(--text-muted); margin-bottom: 1.5rem;">
                                <div><i class="fa-regular fa-circle-question" style="margin-right: 0.4rem; color: var(--accent-cyan);"></i> 10 Coding-Infused Questions</div>
                                <div><i class="fa-regular fa-clock" style="margin-right: 0.4rem; color: var(--accent-rose);"></i> 20 Minutes Count-down</div>
                                <div><i class="fa-solid fa-calculator" style="margin-right: 0.4rem; color: var(--accent-emerald);"></i> +4 Points / -1 Point Marking</div>
                            </div>
                        </div>
                        <button class="btn btn-primary btn-glow" onclick="triggerStartExam('nsat_coding')" style="border-radius: 30px; width: 100%; background: linear-gradient(135deg, #8B5CF6, #6D28D9); border-color: #8B5CF6; margin-top: auto;">
                            <span>Start NSAT Coding Mock</span>
                            <i class="fa-solid fa-play"></i>
                        </button>
                    </div>
                `;

                const nsetScalerCard = `
                    <!-- Card 3: Scaler NSET Mock -->
                    <div class="dashboard-card stat-card prep-option-card" style="display: flex; flex-direction: column; gap: 1rem; border-color: rgba(6,182,212,0.15); box-shadow: inset 0 0 20px rgba(6,182,212,0.05); padding: 2rem;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%;">
                            <div class="card-icon" style="color: var(--accent-cyan); background: rgba(6,182,212,0.1);"><i class="fa-solid fa-laptop-code"></i></div>
                            <span style="font-size: 0.72rem; font-weight: 700; color: var(--accent-cyan); background: rgba(6,182,212,0.12); padding: 0.2rem 0.6rem; border-radius: 20px; text-transform: uppercase;">NSET Scaler</span>
                        </div>
                        <div style="text-align: left;">
                            <h3 style="font-family: var(--font-heading); font-size: 1.15rem; font-weight: 800; color: white; margin-bottom: 0.4rem;">Scaler NSET B.Tech Mock #1</h3>
                            <p style="color: var(--text-secondary); font-size: 0.82rem; line-height: 1.5; margin-bottom: 1.2rem;">
                                Fullscreen simulated trial containing pure numerical integer-input fields. Tests progression series, speed calculations, divisibility remainders, and work ratios.
                            </p>
                            <div style="display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.78rem; color: var(--text-muted); margin-bottom: 1.5rem;">
                                <div><i class="fa-regular fa-circle-question" style="margin-right: 0.4rem; color: var(--accent-cyan);"></i> 10 Integer-Input Questions</div>
                                <div><i class="fa-regular fa-clock" style="margin-right: 0.4rem; color: var(--accent-rose);"></i> 20 Minutes Count-down</div>
                                <div><i class="fa-solid fa-calculator" style="margin-right: 0.4rem; color: var(--accent-emerald);"></i> +4 Points / 0 Point marking</div>
                            </div>
                        </div>
                        <button class="btn btn-secondary btn-glow" onclick="triggerStartExam('nset')" style="border-radius: 30px; width: 100%; border-color: rgba(6,182,212,0.3); color: #C5F2FF; margin-top: auto;">
                            <span>Start NSET Scaler Mock</span>
                            <i class="fa-solid fa-play"></i>
                        </button>
                    </div>
                `;

                let visibleCards = '';
                if (examValue === 'nsat-general') {
                    visibleCards = nsatGeneralCard + nsetScalerCard;
                } else if (examValue === 'nsat-coding') {
                    visibleCards = nsatCodingCard + nsetScalerCard;
                } else if (examValue === 'nset-scaler') {
                    visibleCards = nsetScalerCard + nsatGeneralCard;
                } else {
                    visibleCards = nsatGeneralCard + nsatCodingCard + nsetScalerCard;
                }

                htmlContent = `
                    <div class="view-header">
                        <div>
                            <span class="view-pretitle">Practice Arena</span>
                            <h1 class="view-title">Dual <span class="gradient-text">Exam Simulator</span></h1>
                        </div>
                    </div>
                    <div class="prep-option-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem; max-width: 1000px; margin: 0 auto;">
                        ${visibleCards}
                    </div>
                `;
            }
            break;
            
        case 'resources':
            // Exhaustive search-derived reference desk layout HTML
            htmlContent = `
                <div class="view-header">
                    <div>
                        <span class="view-pretitle">Interactive Reference Desk</span>
                        <h1 class="view-title">Formula & <span class="gradient-text">Rules Sheet</span></h1>
                    </div>
                </div>
                
                <div class="resources-layout">
                    <!-- Left resources sub-navigation -->
                    <aside class="resources-sidebar">
                        <button class="resources-nav-btn active" data-pane="pane-adv-math">
                            <i class="fa-solid fa-square-root-variable"></i> Advanced Math
                        </button>
                        <button class="resources-nav-btn" data-pane="pane-basic-arith">
                            <i class="fa-solid fa-calculator"></i> Basic Quant
                        </button>
                        <button class="resources-nav-btn" data-pane="pane-logic-dec">
                            <i class="fa-solid fa-puzzle-piece"></i> Logic Decoders
                        </button>
                        <button class="resources-nav-btn" data-pane="pane-verbal-roots">
                            <i class="fa-solid fa-spell-check"></i> Verbal Roots
                        </button>
                        <button class="resources-nav-btn" data-pane="pane-blueprint">
                            <i class="fa-solid fa-circle-info"></i> NSAT Blueprint
                        </button>
                    </aside>
                    
                    <!-- Right resources panes -->
                    <div class="resources-main-pane">
                        <!-- Pane 1: Advanced Math -->
                        <div class="resources-pane active" id="pane-adv-math">
                            <div class="flashcard-grid">
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-bolt" style="color: var(--accent-cyan);"></i> L'Hôpital's Limits Shortcut</h4>
                                    <div class="formula-expression">lim (x->a) f(x)/g(x) = lim (x->a) f'(x)/g'(x)</div>
                                    <div class="formula-trick-box">
                                        Use when limit yields <strong>0/0</strong> or <strong>∞/∞</strong>. Differentiate numerator and denominator separately, then substitute!
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-signature"></i> Calculus Derivative Product Rule</h4>
                                    <div class="formula-expression">d/dx [u * v] = u'v + uv'</div>
                                    <div class="formula-trick-box">
                                        E.g. d/dx [x * ln(x)] = (1 * ln(x)) + (x * 1/x) = <strong>ln(x) + 1</strong>. At x = e, value is ln(e)+1 = 2.
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-infinity"></i> Infinite G.P. Sum Rule</h4>
                                    <div class="formula-expression">S_∞ = a / (1 - r)</div>
                                    <div class="formula-trick-box">
                                        Valid only if common ratio satisfies <strong>|r| < 1</strong>. Excellent shortcut for infinite series convergence questions.
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-chart-bar"></i> Binomial Expectation Shortcut</h4>
                                    <div class="formula-expression">E[X] = n * p</div>
                                    <div class="formula-trick-box">
                                        For probability expectation variables (like coin tosses), expected value E[X] is instantly trials (n) multiplied by success chance (p).
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Pane 2: Basic Quant -->
                        <div class="resources-pane" id="pane-basic-arith">
                            <div class="flashcard-grid">
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-percentage"></i> Interest Difference Shortcut</h4>
                                    <div class="formula-expression">CI - SI = P * (R / 100)²</div>
                                    <div class="formula-trick-box">
                                        Shortcut for the mathematical difference between Compound Interest and Simple Interest for a period of exactly <strong>2 years</strong>.
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-gauge-high"></i> Average Speed Formula</h4>
                                    <div class="formula-expression">Avg Speed = 2xy / (x + y)</div>
                                    <div class="formula-trick-box">
                                        Used when a person travels a constant distance at speed <strong>x</strong> and returns at speed <strong>y</strong>.
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-shuffle"></i> AP Averages Shortcut</h4>
                                    <div class="formula-expression">Average = (First + Last) / 2</div>
                                    <div class="formula-trick-box">
                                        The average of any set of consecutive terms in an Arithmetic Progression (A.P.) is simply the first term plus the last divided by 2.
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Pane 3: Logic Decoders -->
                        <div class="resources-pane" id="pane-logic-dec">
                            <div class="flashcard-grid">
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-anchor"></i> Seating "Extreme Anchor" Rule</h4>
                                    <div class="formula-expression">Place Absolute Clues First</div>
                                    <div class="formula-trick-box">
                                        Always locate clues like <em>"A sits at extreme end"</em> and lock them first to fix circular or linear grid coordinates.
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-diagram-project"></i> Venn region partition</h4>
                                    <div class="formula-expression">Assign variables a, b, c, d...</div>
                                    <div class="formula-trick-box">
                                        For 3-circle Venn Diagrams, avoid complex equations. Label the 7 disjoint regions with separate variables and solve linear constraints.
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-compass"></i> Circular Seating orientation</h4>
                                    <div class="formula-expression">Clockwise = Left; CCW = Right</div>
                                    <div class="formula-trick-box">
                                        When people face inside a circle: Left is Clockwise, Right is Counter-Clockwise. Facing outward reverses this rule.
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Pane 4: Verbal Roots -->
                        <div class="resources-pane" id="pane-verbal-roots">
                            <div class="flashcard-grid">
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-language"></i> Root: "ob-" (Stubborn/Against)</h4>
                                    <div class="formula-expression">ob- = stubbornly unyielding</div>
                                    <div class="formula-trick-box">
                                        Unlocks elite vocabulary like <strong>Obdurate</strong> (stubborn), <strong>Obstacle</strong>, <strong>Obfuscate</strong> (make unclear/against).
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-feather"></i> Root: "plac-" (Quiet/Calm)</h4>
                                    <div class="formula-expression">plac- = peace, calm, soothe</div>
                                    <div class="formula-trick-box">
                                        Unlocks vocabulary like <strong>Placid</strong> (calm/serene), <strong>Placated</strong> (soothed), <strong>Implacable</strong> (unyielding).
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-brain"></i> Assumptions Negation Test</h4>
                                    <div class="formula-expression">Negate option -> conclusion collapses</div>
                                    <div class="formula-trick-box">
                                        Turn the option into a negative statement. If the argument's conclusion becomes completely invalid, it is a necessary assumption!
                                    </div>
                                </div>
                                <div class="formula-card">
                                    <h4><i class="fa-solid fa-robot"></i> RC "Literal Robot" Rule</h4>
                                    <div class="formula-expression">Differentiate "False" vs. "Cannot Say"</div>
                                    <div class="formula-trick-box">
                                        <em>Cannot Say</em> means plausible but unsupported. <em>False</em> means directly contradicted. Never speculate beyond text.
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Pane 5: NSAT Blueprint -->
                        <div class="resources-pane" id="pane-blueprint">
                            <div class="formula-card" style="width: 100%;">
                                <h4><i class="fa-solid fa-list-ol"></i> Official NSAT General Blueprint (80 Qs / 180 Mins)</h4>
                                <div style="display: flex; gap: 2rem; margin-top: 1rem; border-top: 1px solid var(--glass-border); padding-top: 1rem;">
                                    <div style="flex: 1;">
                                        <strong>📐 Advanced Math (30 Qs):</strong> Limits, derivatives, integration properties, expected value quota, matrices.
                                    </div>
                                    <div style="flex: 1;">
                                        <strong>🧩 Logical Reasoning (30 Qs):</strong> Linear arrangements, Venn diagrams, logical puzzles.
                                    </div>
                                    <div style="flex: 1;">
                                        <strong>✍️ English Verbal (20 Qs):</strong> Comprehension, error spotting, vocabulary root matches.
                                    </div>
                                </div>
                            </div>
                            <div class="formula-card" style="width: 100%;">
                                <h4><i class="fa-solid fa-scale-balanced"></i> expected utility guessing probability</h4>
                                <div class="formula-expression">Expected Value of Guess = (+4 * P(Success)) - (1 * P(Failure))</div>
                                <div class="formula-trick-box" style="text-align: left;">
                                    Under strict NSAT +4 / -1 negative scoring:
                                    <ul style="margin-left: 1.2rem; margin-top: 0.5rem; line-height: 1.6;">
                                        <li>Blind guessing (4 choices): Expected value = (+4 * 0.25) - (1 * 0.75) = <strong>+0.25 points</strong> (statistically positive but high-risk).</li>
                                        <li>Eliminating 1 wrong choice: Expected value = (+4 * 0.33) - (1 * 0.67) = <strong>+0.66 points</strong>.</li>
                                        <li>Eliminating 2 wrong choices: Expected value = (+4 * 0.50) - (1 * 0.50) = <strong>+1.50 points</strong> (extremely favorable, highly recommended!).</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            break;
            
        case 'api-settings':
            // Render active API Keys configuration panel with Masking toggles & Padlock unlockmodal
            htmlContent = `
                <div class="view-header">
                    <div>
                        <span class="view-pretitle">Configurations</span>
                        <h1 class="view-title">AI Provider <span class="gradient-text">Settings</span></h1>
                    </div>
                </div>

                <div class="settings-container" style="padding: 0 2.8rem; max-width: 900px; margin-bottom: 3rem;">
                    <div class="dashboard-card" style="margin-bottom: 2rem; position: relative;">
                        <!-- Lock badge indicator -->
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                            <h2 style="font-family: var(--font-heading); font-size: 1.5rem; font-weight: 800; margin: 0;">AI Tutor Config</h2>
                            <div class="credentials-lock-badge ${AppState.apiSettings.isLocked ? '' : 'unlocked'}" id="lock-status-badge">
                                <i class="fa-solid ${AppState.apiSettings.isLocked ? 'fa-lock' : 'fa-lock-open'}"></i>
                                <span id="lock-status-text">${AppState.apiSettings.isLocked ? 'Securely Locked' : 'Unlocked & Editable'}</span>
                            </div>
                        </div>

                        <p style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 2.2rem; line-height: 1.5;">
                            Configure your client-side API keys to connect the AI Tutor chatbot directly to premium LLM inference endpoints. Credentials are saved locally in your browser's private <code>localStorage</code>.
                        </p>
                        
                        <form id="api-keys-form" onsubmit="saveApiSettings(event)">
                            <!-- Dropdown for Active Provider -->
                            <div class="input-group" style="margin-bottom: 2rem;">
                                <label for="active-provider">Active LLM Provider</label>
                                <div class="input-field-wrapper">
                                    <span class="input-icon"><i class="fa-solid fa-robot"></i></span>
                                    <select id="active-provider" onchange="toggleProviderSettings(this.value)" style="border-radius: 30px;" ${AppState.apiSettings.isLocked ? 'disabled' : ''}>
                                        <option value="mock" ${AppState.apiSettings.activeProvider === 'mock' ? 'selected' : ''}>Offline / Local Practice Questions (Default)</option>
                                        <option value="groq" ${AppState.apiSettings.activeProvider === 'groq' ? 'selected' : ''}>Groq (Llama 3.3 70B Versatile)</option>
                                        <option value="cerebras" ${AppState.apiSettings.activeProvider === 'cerebras' ? 'selected' : ''}>Cerebras (Llama 3.1 70B - High Speed)</option>
                                        <option value="gemini" ${AppState.apiSettings.activeProvider === 'gemini' ? 'selected' : ''}>Google Gemini (Gemini 1.5 Flash)</option>
                                        <option value="mistral" ${AppState.apiSettings.activeProvider === 'mistral' ? 'selected' : ''}>Mistral AI (open-mistral-7b)</option>
                                        <option value="huggingface" ${AppState.apiSettings.activeProvider === 'huggingface' ? 'selected' : ''}>Hugging Face Inference (Llama 3 8B)</option>
                                    </select>
                                </div>
                            </div>

                            <!-- Fields for each of the 5 providers -->
                            <div class="provider-key-fields" style="display: flex; flex-direction: column; gap: 1.5rem;">
                                <!-- Groq -->
                                <div class="input-group">
                                    <label for="key-groq" style="display: flex; justify-content: space-between; align-items: center;">
                                        <span>Groq API Key</span>
                                        <a href="https://console.groq.com/" target="_blank" style="font-size: 0.75rem; text-decoration: none; color: var(--accent-blue);">Get Key <i class="fa-solid fa-up-right-from-square"></i></a>
                                    </label>
                                    <div class="input-field-wrapper">
                                        <span class="input-icon"><i class="fa-solid fa-key"></i></span>
                                        <input type="password" id="key-groq" class="${AppState.apiSettings.isLocked ? 'key-input-locked' : ''}" value="${AppState.apiSettings.keys.groq}" placeholder="Enter Groq API key (gsk_...)" ${AppState.apiSettings.isLocked ? 'disabled' : ''}>
                                        <button type="button" class="input-eye-btn" onclick="toggleKeyVisibility('key-groq', this)"><i class="fa-solid fa-eye"></i></button>
                                    </div>
                                </div>

                                <!-- Cerebras -->
                                <div class="input-group">
                                    <label for="key-cerebras" style="display: flex; justify-content: space-between; align-items: center;">
                                        <span>Cerebras API Key</span>
                                        <a href="https://cloud.cerebras.ai/" target="_blank" style="font-size: 0.75rem; text-decoration: none; color: var(--accent-blue);">Get Key <i class="fa-solid fa-up-right-from-square"></i></a>
                                    </label>
                                    <div class="input-field-wrapper">
                                        <span class="input-icon"><i class="fa-solid fa-key"></i></span>
                                        <input type="password" id="key-cerebras" class="${AppState.apiSettings.isLocked ? 'key-input-locked' : ''}" value="${AppState.apiSettings.keys.cerebras}" placeholder="Enter Cerebras API key (csk_...)" ${AppState.apiSettings.isLocked ? 'disabled' : ''}>
                                        <button type="button" class="input-eye-btn" onclick="toggleKeyVisibility('key-cerebras', this)"><i class="fa-solid fa-eye"></i></button>
                                    </div>
                                </div>

                                <!-- Gemini -->
                                <div class="input-group">
                                    <label for="key-gemini" style="display: flex; justify-content: space-between; align-items: center;">
                                        <span>Gemini API Key (Supports comma-separated rotation list)</span>
                                        <a href="https://aistudio.google.com/" target="_blank" style="font-size: 0.75rem; text-decoration: none; color: var(--accent-blue);">Get Key <i class="fa-solid fa-up-right-from-square"></i></a>
                                    </label>
                                    <div class="input-field-wrapper">
                                        <span class="input-icon"><i class="fa-solid fa-key"></i></span>
                                        <input type="password" id="key-gemini" class="${AppState.apiSettings.isLocked ? 'key-input-locked' : ''}" value="${AppState.apiSettings.keys.gemini}" placeholder="Enter Gemini API key or key1,key2,key3..." ${AppState.apiSettings.isLocked ? 'disabled' : ''}>
                                        <button type="button" class="input-eye-btn" onclick="toggleKeyVisibility('key-gemini', this)"><i class="fa-solid fa-eye"></i></button>
                                    </div>
                                </div>

                                <!-- Mistral -->
                                <div class="input-group">
                                    <label for="key-mistral" style="display: flex; justify-content: space-between; align-items: center;">
                                        <span>Mistral API Key</span>
                                        <a href="https://console.mistral.ai/" target="_blank" style="font-size: 0.75rem; text-decoration: none; color: var(--accent-blue);">Get Key <i class="fa-solid fa-up-right-from-square"></i></a>
                                    </label>
                                    <div class="input-field-wrapper">
                                        <span class="input-icon"><i class="fa-solid fa-key"></i></span>
                                        <input type="password" id="key-mistral" class="${AppState.apiSettings.isLocked ? 'key-input-locked' : ''}" value="${AppState.apiSettings.keys.mistral}" placeholder="Enter Mistral API key" ${AppState.apiSettings.isLocked ? 'disabled' : ''}>
                                        <button type="button" class="input-eye-btn" onclick="toggleKeyVisibility('key-mistral', this)"><i class="fa-solid fa-eye"></i></button>
                                    </div>
                                </div>

                                <!-- Hugging Face -->
                                <div class="input-group">
                                    <label for="key-huggingface" style="display: flex; justify-content: space-between; align-items: center;">
                                        <span>Hugging Face Access Token</span>
                                        <a href="https://huggingface.co/settings/tokens" target="_blank" style="font-size: 0.75rem; text-decoration: none; color: var(--accent-blue);">Get Token <i class="fa-solid fa-up-right-from-square"></i></a>
                                    </label>
                                    <div class="input-field-wrapper">
                                        <span class="input-icon"><i class="fa-solid fa-key"></i></span>
                                        <input type="password" id="key-huggingface" class="${AppState.apiSettings.isLocked ? 'key-input-locked' : ''}" value="${AppState.apiSettings.keys.huggingface}" placeholder="Enter Hugging Face token (hf_...)" ${AppState.apiSettings.isLocked ? 'disabled' : ''}>
                                        <button type="button" class="input-eye-btn" onclick="toggleKeyVisibility('key-huggingface', this)"><i class="fa-solid fa-eye"></i></button>
                                    </div>
                                </div>
                            </div>

                            <!-- Success/Failure visual alert box -->
                            <div id="settings-status-msg" class="error-msg-box" style="display: none; margin-top: 1.5rem;">
                                <i class="fa-solid fa-circle-check"></i>
                                <span id="status-text">Settings saved successfully!</span>
                            </div>

                            <!-- Dashboard settings action buttons -->
                            <div style="display: flex; gap: 1.2rem; margin-top: 2.2rem;">
                                ${AppState.apiSettings.isLocked ? `
                                    <button type="button" class="btn btn-secondary btn-glow" onclick="promptUnlockApiSettings()" style="border-radius: 30px; flex-grow: 1;">
                                        <span>Unlock API Settings</span>
                                        <i class="fa-solid fa-lock-open"></i>
                                    </button>
                                ` : `
                                    <button type="submit" class="btn btn-primary btn-glow" style="border-radius: 30px; flex-grow: 1;">
                                        <span>Save & Lock Credentials</span>
                                        <i class="fa-solid fa-floppy-disk"></i>
                                    </button>
                                `}
                                <button type="button" class="btn btn-secondary" onclick="testActiveConnection()" style="border-radius: 30px;">
                                    <span>Test Active API Connection</span>
                                    <i class="fa-solid fa-plug"></i>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <!-- Custom Modal for universal '0000' password unlock verification -->
                <div id="unlock-modal" class="unlock-modal-overlay">
                    <div class="unlock-dialog-card">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.2rem;">
                            <h3 style="font-family: var(--font-heading); font-size: 1.15rem; font-weight: 800; margin: 0; color: white;">Unlock Credentials</h3>
                            <button type="button" onclick="closeUnlockModal()" style="background: transparent; border: none; color: var(--text-muted); cursor: pointer; font-size: 1.2rem;"><i class="fa-solid fa-xmark"></i></button>
                        </div>
                        <p style="color: var(--text-secondary); font-size: 0.85rem; margin-bottom: 1.5rem; line-height: 1.45;">
                            Security Shield: Enter the universal master unlock password to reveal and edit saved API key fields.
                        </p>
                        
                        <div id="unlock-error-msg" class="error-msg-box" style="display: none; margin-bottom: 1.2rem; padding: 0.6rem 1rem;">
                            <i class="fa-solid fa-triangle-exclamation" style="font-size: 0.8rem;"></i>
                            <span id="unlock-error-text" style="font-size: 0.8rem;">Incorrect universal master password.</span>
                        </div>

                        <div class="input-group" style="margin-bottom: 1.5rem;">
                            <label for="unlock-pass-input">Universal Password</label>
                            <div class="input-field-wrapper">
                                <span class="input-icon"><i class="fa-solid fa-key"></i></span>
                                <input type="password" id="unlock-pass-input" placeholder="Enter universal password" required style="border-radius: 30px;">
                            </div>
                        </div>

                        <button type="button" class="btn btn-primary btn-glow" onclick="submitUnlockMasterPassword()" style="border-radius: 30px; width: 100%;">
                            <span>Authenticate Shield</span>
                            <i class="fa-solid fa-unlock-keyhole"></i>
                        </button>
                    </div>
                </div>
            `;
            break;
    }
    
    // Inject dynamic HTML content
    DOM.mainContentArea.innerHTML = htmlContent;
    
    // Initialize tab handlers
    if (tab === 'chatbot') {
        initializeChatbotHandlers();
    } else if (tab === 'resources') {
        initializeResourcesTabHandlers();
    }
}

// Handler inside Resources/Formula sheet view tab switcher
function initializeResourcesTabHandlers() {
    const navButtons = document.querySelectorAll('.resources-nav-btn');
    const panes = document.querySelectorAll('.resources-pane');
    
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            navButtons.forEach(b => b.classList.remove('active'));
            panes.forEach(p => p.classList.remove('active'));
            
            btn.classList.add('active');
            const targetPaneId = btn.getAttribute('data-pane');
            const targetPane = document.getElementById(targetPaneId);
            if (targetPane) targetPane.classList.add('active');
        });
    });
}

// Toggle key visibility show/hide peeking eye
function toggleKeyVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    
    const icon = btn.querySelector('i');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-solid fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fa-solid fa-eye';
    }
}

// Credentials lock manager - save settings
function saveApiSettings(e) {
    e.preventDefault();
    
    const activeVal = document.getElementById('active-provider').value;
    const gKey = document.getElementById('key-gemini').value.trim();
    const grKey = document.getElementById('key-groq').value.trim();
    const cKey = document.getElementById('key-cerebras').value.trim();
    const mKey = document.getElementById('key-mistral').value.trim();
    const hKey = document.getElementById('key-huggingface').value.trim();
    
    AppState.apiSettings.activeProvider = activeVal;
    AppState.apiSettings.keys.gemini = gKey;
    AppState.apiSettings.keys.groq = grKey;
    AppState.apiSettings.keys.cerebras = cKey;
    AppState.apiSettings.keys.mistral = mKey;
    AppState.apiSettings.keys.huggingface = hKey;
    AppState.apiSettings.isLocked = true; // Automatically Lock upon save!
    
    // Save to LocalStorage
    localStorage.setItem('aptiprep_api_settings', JSON.stringify(AppState.apiSettings));
    
    // Display visual success toast
    showSettingsFeedback(true, "API keys successfully saved and securely locked.");
    
    // Transition Settings UI view back to Locked layout after 1.5 seconds
    setTimeout(() => {
        renderTabView('api-settings');
    }, 1200);
}

// Lock manager - open master unlock prompt
function promptUnlockApiSettings() {
    const modal = document.getElementById('unlock-modal');
    const input = document.getElementById('unlock-pass-input');
    const err = document.getElementById('unlock-error-msg');
    
    if (modal && input) {
        err.style.display = 'none';
        input.value = '';
        modal.classList.add('active');
        setTimeout(() => input.focus(), 150);
    }
}

// Lock manager - close unlock prompt
function closeUnlockModal() {
    const modal = document.getElementById('unlock-modal');
    if (modal) modal.classList.remove('active');
}

// Lock manager - verify universal '0000' password challenge
function submitUnlockMasterPassword() {
    const input = document.getElementById('unlock-pass-input');
    const err = document.getElementById('unlock-error-msg');
    
    if (!input) return;
    
    const val = input.value;
    if (val === '0000') {
        // Universal match success!
        AppState.apiSettings.isLocked = false;
        closeUnlockModal();
        renderTabView('api-settings');
    } else {
        // Display error feedback with shake animation
        if (err) {
            err.style.display = 'flex';
            err.style.animation = 'none';
            err.offsetHeight; // force reflow
            err.style.animation = '';
        }
    }
}
window.closeUnlockModal = closeUnlockModal;
window.submitUnlockMasterPassword = submitUnlockMasterPassword;
window.promptUnlockApiSettings = promptUnlockApiSettings;
window.toggleKeyVisibility = toggleKeyVisibility;
window.saveApiSettings = saveApiSettings;

// Display settings panel notifications
function showSettingsFeedback(isSuccess, message) {
    const box = document.getElementById('settings-status-msg');
    const txt = document.getElementById('status-text');
    
    if (box && txt) {
        txt.textContent = message;
        if (isSuccess) {
            box.style.background = 'rgba(16, 185, 129, 0.08)';
            box.style.borderColor = 'rgba(16, 185, 129, 0.2)';
            box.style.color = '#A7F3D0';
            box.querySelector('i').className = 'fa-solid fa-circle-check';
        } else {
            box.style.background = 'rgba(239, 68, 68, 0.08)';
            box.style.borderColor = 'rgba(239, 68, 68, 0.2)';
            box.style.color = '#FCA5A5';
            box.querySelector('i').className = 'fa-solid fa-triangle-exclamation';
        }
        
        box.style.display = 'flex';
        box.style.animation = 'none';
        box.offsetHeight; // force reflow
        box.style.animation = '';
    }
}

// ----------------------------------------------------
// CLIENT-SIDE ASYNCHRONOUS API QUERY ENGINES
// ----------------------------------------------------

// Active Provider Connection diagnostics verifier tool
async function testActiveConnection() {
    const provider = document.getElementById('active-provider').value;
    let key = '';
    
    if (provider === 'mock') {
        showSettingsFeedback(true, "Offline / Local Mode active. Connection test bypassed.");
        return;
    }
    
    // Check if locked vs editable to grab from inputs vs state
    const inputFieldMap = {
        gemini: 'key-gemini',
        groq: 'key-groq',
        mistral: 'key-mistral',
        cerebras: 'key-cerebras',
        huggingface: 'key-huggingface'
    };
    
    const input = document.getElementById(inputFieldMap[provider]);
    if (input) {
        key = input.value.trim();
    } else {
        key = AppState.apiSettings.keys[provider];
    }
    
    if (!key) {
        showSettingsFeedback(false, `Connection diagnostics failed: Key for ${provider.toUpperCase()} is empty.`);
        return;
    }
    
    // Show testing notification
    showSettingsFeedback(true, `Connecting to ${provider.toUpperCase()} endpoint...`);
    const statusTxt = document.getElementById('status-text');
    statusTxt.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="margin-right: 0.5rem;"></i> Testing connection to ${provider.toUpperCase()}...`;
    
    try {
        let isSuccess = false;
        let errMsg = '';
        
        const testMessages = [{ role: 'user', content: 'Hi, respond with OK and nothing else.' }];
        
        switch (provider) {
            case 'gemini':
                // Rotate to first key in case of comma-separated list
                const primaryGeminiKey = key.split(',')[0];
                isSuccess = await fetchGeminiConnectionTest(primaryGeminiKey);
                break;
            case 'groq':
                isSuccess = await fetchGroqConnectionTest(key);
                break;
            case 'cerebras':
                isSuccess = await fetchCerebrasConnectionTest(key);
                break;
            case 'mistral':
                isSuccess = await fetchMistralConnectionTest(key);
                break;
            case 'huggingface':
                isSuccess = await fetchHFConnectionTest(key);
                break;
        }
        
        if (isSuccess) {
            showSettingsFeedback(true, `Connection successful! ${provider.toUpperCase()} API endpoint verified and fully active.`);
        } else {
            showSettingsFeedback(false, `Connection failed. Verify your ${provider.toUpperCase()} API key, credentials quota, or internet.`);
        }
        
    } catch (err) {
        showSettingsFeedback(false, `Connection diagnostics failed: ${err.message}`);
    }
}
window.testActiveConnection = testActiveConnection;

// 1. Gemini REST Test Client
async function fetchGeminiConnectionTest(apiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: "Respond with the word OK and nothing else." }] }]
        })
    });
    if (!response.ok) return false;
    const data = await response.json();
    return data && data.candidates && data.candidates[0].content.parts[0].text;
}

// 2. Groq Test Client
async function fetchGroqConnectionTest(apiKey) {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'llama-3.1-8b-instant',
            messages: [{ role: 'user', content: 'Respond with OK' }],
            max_tokens: 10
        })
    });
    return response.ok;
}

// 3. Cerebras Test Client
async function fetchCerebrasConnectionTest(apiKey) {
    const response = await fetch('https://api.cerebras.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'llama-3.3-70b',
            messages: [{ role: 'user', content: 'Respond with OK' }],
            max_tokens: 10
        })
    });
    return response.ok;
}

// 4. Mistral Test Client
async function fetchMistralConnectionTest(apiKey) {
    const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'mistral-small-latest',
            messages: [{ role: 'user', content: 'Respond with OK' }],
            max_tokens: 10
        })
    });
    return response.ok;
}

// 5. Hugging Face Test Client
async function fetchHFConnectionTest(apiKey) {
    const response = await fetch('https://router.huggingface.co/novita/v3/openai/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'meta-llama/llama-3.1-8b-instruct',
            messages: [{ role: 'user', content: 'Respond with OK' }],
            max_tokens: 10
        })
    });
    return response.ok;
}

// ----------------------------------------------------
// FULL CONVERSATIONAL CHATBOT ENGINE
// ----------------------------------------------------

// Process keywords and serve AI tutoring actions
async function processBotResponse(text) {
    const query = text.toLowerCase().trim();
    const isGeneral = AppState.user && AppState.user.examValue === 'nsat-general';

    // Tailored Track check: NSAT General blocks coding questions
    if (isGeneral && (query.includes('coding') || query.includes('python') || query.includes('debug') || query.includes('code'))) {
        appendChatBubble('bot', `
            ⚠️ <strong>Track Focus Warning:</strong><br>
            Your active study track is <strong>Newton B.Tech NSAT (General)</strong>, which does not contain programming modules or coding segments. 
            <br><br>
            💡 <strong>Quick Actions — Click to practice:</strong>
            <div class="chat-quick-actions">
                <button class="chat-action-chip" onclick="triggerQuickAction('math question')">
                    <i class="fa-solid fa-square-root-variable" style="color: #60A5FA;"></i> Math Question
                </button>
                <button class="chat-action-chip" onclick="triggerQuickAction('logic question')">
                    <i class="fa-solid fa-puzzle-piece" style="color: #22D3EE;"></i> Logic Question
                </button>
                <button class="chat-action-chip" onclick="triggerQuickAction('verbal question')">
                    <i class="fa-solid fa-spell-check" style="color: #34D399;"></i> Verbal Question
                </button>
            </div>
        `);
        return;
    }


    // 1. Process local static keyword commands (syllabus, etc.)
    if (query === 'syllabus' || query === 'exam' || query === 'pattern' || query === 'guidelines') {
        if (isGeneral) {
            appendChatBubble('bot', `
                Here is the visual checklist of your **Newton B.Tech NSAT (General)** entrance exam structure:
                <br><br>
                📝 **Format:** 80 Multiple Choice Questions (MCQs) in 180 Minutes (3 hours).<br>
                🔢 **Scoring Scheme:** **+4** for each correct answer; **-1** negative marking for each incorrect answer.<br>
                📐 **Sectional Cut-Off:** Focus heavily on **Advanced Math**, as this section is mandatory to qualify.
                <br><br>
                📐 **Advanced Math (30 Qs):** Calculus derivatives, limits, expected probability, matrices.<br>
                🧩 **Logical Reasoning (30 Qs):** Linear arrangements, Venn cardinalities, blood lines.<br>
                ✍️ **English Verbal (20 Qs):** Reading comprehension, sentence correction, word roots.
            `);
        } else {
            appendChatBubble('bot', `
                Exam syllabus overview parameters verified. 80 questions in 3 hours with +4 / -1 negative markings. Segments: Math, Logic, and Coding.
            `);
        }
        return;
    }

    // 2. Determine active provider routing
    const provider = AppState.apiSettings.activeProvider;
    const key = AppState.apiSettings.keys[provider];
    
    // If local/mock selected, or if credentials are empty, fall back gracefully to local questionBank!
    if (provider === 'mock' || !key) {
        if (provider !== 'mock' && !key) {
            appendChatBubble('bot', `
                💡 <em>Notice: No active API key found for <strong>${provider.toUpperCase()}</strong>. Falling back to the offline mock question bank.</em>
            `);
        }
        
        // Router for offline static questions
        if (query.includes('math') || query.includes('calculus') || query.includes('probability')) {
            const randQ = QUESTION_BANK.math[Math.floor(Math.random() * QUESTION_BANK.math.length)];
            servePracticeQuestion(randQ);
        } else if (query.includes('logic') || query.includes('puzzle') || query.includes('venn') || query.includes('seating')) {
            const randQ = QUESTION_BANK.logic[Math.floor(Math.random() * QUESTION_BANK.logic.length)];
            servePracticeQuestion(randQ);
        } else if (query.includes('verbal') || query.includes('english') || query.includes('vocabulary') || query.includes('opposite')) {
            const randQ = QUESTION_BANK.verbal[Math.floor(Math.random() * QUESTION_BANK.verbal.length)];
            servePracticeQuestion(randQ);
        } else if (query.includes('coding') || query.includes('python') || query.includes('debug')) {
            const randQ = QUESTION_BANK.coding[Math.floor(Math.random() * QUESTION_BANK.coding.length)];
            servePracticeQuestion(randQ);
        } else {
            // General offline chatting
            appendChatBubble('bot', `
                I am here to coach you. Try requesting a practice question to start working interactively!<br><br>
                💡 <strong>Quick Actions — Click to practice instantly:</strong>
                <div class="chat-quick-actions">
                    <button class="chat-action-chip" onclick="triggerQuickAction('math question')">
                        <i class="fa-solid fa-square-root-variable" style="color: #60A5FA;"></i> Math Question
                    </button>
                    <button class="chat-action-chip" onclick="triggerQuickAction('logic question')">
                        <i class="fa-solid fa-puzzle-piece" style="color: #22D3EE;"></i> Logic Question
                    </button>
                    ${isGeneral ? `
                        <button class="chat-action-chip" onclick="triggerQuickAction('verbal question')">
                            <i class="fa-solid fa-spell-check" style="color: #34D399;"></i> Verbal Question
                        </button>
                    ` : `
                        <button class="chat-action-chip" onclick="triggerQuickAction('coding question')">
                            <i class="fa-solid fa-code" style="color: #34D399;"></i> Coding Question
                        </button>
                    `}
                </div>
            `);

        }
        return;
    }

    // 3. Active LLM Chat Routing
    try {
        const chatMessages = getRecentChatHistory(text);
        const typingId = showTypingIndicator();
        
        let responseText = '';
        
        switch (provider) {
            case 'gemini':
                responseText = await queryGeminiRouter(key, chatMessages, isGeneral);
                break;
            case 'groq':
                responseText = await queryGroqRouter(key, chatMessages, isGeneral);
                break;
            case 'cerebras':
                responseText = await queryCerebrasRouter(key, chatMessages, isGeneral);
                break;
            case 'mistral':
                responseText = await queryMistralRouter(key, chatMessages, isGeneral);
                break;
            case 'huggingface':
                responseText = await queryHFRouter(key, chatMessages, isGeneral);
                break;
        }
        
        removeTypingIndicator(typingId);
        
        // 4. Parse LLM response: JSON question block vs standard concept chat
        const parsedQ = parseDynamicQuestion(responseText);
        if (parsedQ && parsedQ.id && parsedQ.question) {
            // Serve Dynamic Question card in feed
            servePracticeQuestion(parsedQ);
        } else {
            // Standard conversational chat bubble
            appendChatBubble('bot', formatMarkdown(responseText));
        }
        
    } catch (err) {
        let suggestionText = '';
        const errMsg = err.message.toLowerCase();
        if (errMsg.includes('quota') || errMsg.includes('limit') || errMsg.includes('429') || errMsg.includes('403') || errMsg.includes('credit') || errMsg.includes('balance')) {
            suggestionText = `<br><br>💡 <strong>Pro-Tip:</strong> Your Groq API key quota appears to be exhausted or rate-limited. Go to the <strong>API Settings</strong> tab, unlock with passcode <strong>0000</strong>, and switch your provider to <strong>Google Gemini (Gemini 1.5 Flash)</strong> (which auto-rotates across 4 preloaded keys for maximum uptime!) or <strong>Cerebras</strong>.`;
        } else {
            suggestionText = `<br><br>Please check your API key, local network connection, or provider limits.`;
        }
        appendChatBubble('bot', `
            🔴 <strong>API Request Error:</strong> ${err.message}
            ${suggestionText}
            <br><br>Automatically switching to offline practice resources...
        `);
    }
}

// Chatbot Event Listeners & Input Handlers Initializer
function initializeChatbotHandlers() {
    const sendBtn = document.getElementById('chat-send-btn');
    const inputField = document.getElementById('chat-input-text');
    
    if (sendBtn) {
        sendBtn.addEventListener('click', handleChatSend);
    }
    
    if (inputField) {
        inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                handleChatSend();
            }
        });
    }
    
    // Scratchpad slide-out pane tab buttons click listener
    const tabButtons = document.querySelectorAll('.scratchpad-tab-btn');
    const panes = document.querySelectorAll('.scratchpad-content-pane');
    
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            tabButtons.forEach(b => b.classList.remove('active'));
            panes.forEach(p => p.classList.remove('active'));
            
            btn.classList.add('active');
            const targetPaneId = btn.getAttribute('data-tab-pane');
            const targetPane = document.getElementById(targetPaneId);
            if (targetPane) targetPane.classList.add('active');
        });
    });
    
    // Blackboard notes auto-saving & auto-restoring
    const scratchpadArea = document.getElementById('scratchpad-text-area');
    if (scratchpadArea) {
        // Restore notes
        const savedNotes = localStorage.getItem('aptiprep_scratchpad_notes');
        if (savedNotes) {
            scratchpadArea.value = savedNotes;
        }
        
        // Auto-save on typing
        scratchpadArea.addEventListener('input', (e) => {
            localStorage.setItem('aptiprep_scratchpad_notes', e.target.value);
        });
    }
}

// Handle sending of user message
function handleChatSend() {
    const inputField = document.getElementById('chat-input-text');
    if (!inputField) return;
    
    const text = inputField.value.trim();
    if (!text) return;
    
    // Clear input
    inputField.value = '';
    
    // Append user bubble to feed
    appendChatBubble('user', text);
    
    // Process bot response
    processBotResponse(text);
}

// Append new chat bubble message to scrolling chat screen
function appendChatBubble(sender, content, extraHTML = '') {
    const container = document.getElementById('chat-messages-container');
    if (!container) return;
    
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble msg-${sender}`;
    
    const avatarHTML = sender === 'bot' 
        ? `<div class="chat-bubble-avatar">AP</div>`
        : `<div class="chat-bubble-avatar" style="background: var(--accent-blue); color: white;">ST</div>`;
        
    const contentDiv = document.createElement('div');
    contentDiv.className = 'chat-bubble-content';
    contentDiv.innerHTML = `<div>${content}</div>`;
    
    if (extraHTML) {
        if (extraHTML instanceof HTMLElement) {
            contentDiv.appendChild(extraHTML);
        } else {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = extraHTML;
            while (tempDiv.firstChild) {
                contentDiv.appendChild(tempDiv.firstChild);
            }
        }
    }
    
    if (sender === 'bot') {
        bubble.innerHTML = avatarHTML;
        bubble.appendChild(contentDiv);
    } else {
        bubble.appendChild(contentDiv);
        const tempContainer = document.createElement('div');
        tempContainer.innerHTML = avatarHTML;
        bubble.appendChild(tempContainer.firstElementChild);
    }
    
    // Find or create scroll spacer at the bottom of the chat container
    let spacer = container.querySelector('.chat-scroll-spacer');
    if (!spacer) {
        spacer = document.createElement('div');
        spacer.className = 'chat-scroll-spacer';
        spacer.style.height = '80px';
        spacer.style.minHeight = '80px';
        spacer.style.flexShrink = '0';
        container.appendChild(spacer);
    }
    
    // Insert new bubble right before the spacer
    container.insertBefore(bubble, spacer);
    
    // Render dynamic math LaTeX blocks if KaTeX is loaded
    if (window.renderMathInElement) {
        renderMathInElement(bubble, {
            delimiters: [
                {left: '$$', right: '$$', display: true},
                {left: '$', right: '$', display: false},
                {left: '\\(', right: '\\)', display: false},
                {left: '\\[', right: '\\]', display: true}
            ],
            throwOnError: false
        });
        
        // Protect KaTeX elements from auto-translation layout mangling
        bubble.querySelectorAll('.katex').forEach(el => {
            el.classList.add('notranslate');
            el.setAttribute('translate', 'no');
        });
    }
    
    // Scroll smoothly to bottom, deferred by 100ms to allow layout rendering and height recalculations
    setTimeout(() => {
        container.scrollTop = container.scrollHeight;
    }, 100);
}

// Render dynamic animated typing indicator
function showTypingIndicator() {
    const container = document.getElementById('chat-messages-container');
    if (!container) return null;
    
    const typingId = 'typing-' + Date.now();
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble msg-bot';
    bubble.id = typingId;
    bubble.innerHTML = `
        <div class="chat-bubble-avatar">AP</div>
        <div class="chat-bubble-content">
            <div class="typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        </div>
    `;
    
    // Find or create scroll spacer at the bottom of the chat container
    let spacer = container.querySelector('.chat-scroll-spacer');
    if (!spacer) {
        spacer = document.createElement('div');
        spacer.className = 'chat-scroll-spacer';
        spacer.style.height = '80px';
        spacer.style.minHeight = '80px';
        spacer.style.flexShrink = '0';
        container.appendChild(spacer);
    }
    
    // Insert typing indicator right before the spacer
    container.insertBefore(bubble, spacer);
    
    // Scroll smoothly to bottom, deferred to allow layout calculations to finish
    setTimeout(() => {
        container.scrollTop = container.scrollHeight;
    }, 50);
    
    return typingId;
}

// Remove animated typing indicator
function removeTypingIndicator(typingId) {
    if (!typingId) return;
    const el = document.getElementById(typingId);
    if (el) {
        el.remove();
    }
}

// Extract conversation memory (keeps last 6 bubbles)
function getRecentChatHistory(newUserMessageText) {
    const messages = [];
    const container = document.getElementById('chat-messages-container');
    if (!container) return [{ role: 'user', content: newUserMessageText }];
    
    const bubbles = container.querySelectorAll('.chat-bubble');
    // Read last 6 elements to avoid token bloat
    const startIdx = Math.max(0, bubbles.length - 6);
    
    for (let i = startIdx; i < bubbles.length; i++) {
        const b = bubbles[i];
        const isBot = b.classList.contains('msg-bot');
        // Extract plain text contents, strip html
        const text = b.querySelector('.chat-bubble-content').textContent.trim();
        messages.push({
            role: isBot ? 'assistant' : 'user',
            content: text.substring(0, 400) // limit characters
        });
    }
    
    // Add current user prompt
    messages.push({ role: 'user', content: newUserMessageText });
    return messages;
}

// System Prompt guides dynamic questions and keeps explanations step-by-step
function buildSystemInstruction(isGeneralLegacy) {
    const examValue = (AppState.user && AppState.user.examValue) || (isGeneralLegacy ? 'nsat-general' : 'both');
    let syllabusDetails = '';
    
    if (examValue === 'nsat-general') {
        syllabusDetails = "Newton B.Tech NSAT (General) syllabus which ONLY contains: Advanced Math (calculus, sets, probability, matrices), Logical Aptitude (arrangements, Venn sets), and English Verbal (sentence correction, roots). There is ABSOLUTELY NO CODING or programming in this track.";
    } else if (examValue === 'nsat-coding') {
        syllabusDetails = "Newton B.Tech NSAT (Coding) syllabus which contains: Advanced Math (calculus, sets, probability, matrices), Logical Aptitude (arrangements, Venn sets), and Python programming/OOP. There is NO English Verbal in this track.";
    } else if (examValue === 'nset-scaler') {
        syllabusDetails = "Scaler School of Tech NSET syllabus focusing heavily on: Advanced Math (calculus, sets, probability, matrices), Quant Math (speed, work, divisibility), and Logical Aptitude. Questions are often numerical/integer inputs.";
    } else {
        syllabusDetails = "Newton B.Tech NSAT and Scaler NSET syllabus including Advanced Math, Logical Aptitude, English Verbal, and Python algorithmic programming.";
    }

    return `You are "AptiTutor", an encouraging, elite tech school coach for students preparing for the high-achieving NSAT and NSET exams.
Your core teaching philosophy is INCREMENTAL MENTORING. Never give immediate full answers. Instead, provide step-by-step guidance, clues, and encouragement.

Active student path: ${syllabusDetails}

Core Guidelines:
1. If the user asks for a practice question (e.g. "math question", "calculus puzzle", "logic question", "verbal question", or asks to "practice similar concept"), you MUST generate a new, original, highly realistic practice question suited for this exam, and output it STRICTLY as a JSON object enclosed inside a \`\`\`json and \`\`\` code block.
The JSON structure MUST be precisely:
{
  "id": "gen_${Math.floor(Math.random()*100000)}",
  "category": "Advanced Math — Calculus",
  "question": "The question content. Formulate all mathematical expressions, variables, and equations using standard high-fidelity LaTeX wrapped in single dollar signs (e.g., $f(x) = \\frac{x^2 - 4x + 3}{x - 2}$ or $\\lim_{x \\to 2}$ or $x = 2$). ALWAYS formulate all math in explanation, hints, and choices inside single dollar signs as well.",
  "type": "mcq",
  "choices": ["Option A", "Option B", "Option C", "Option D"],
  "correctIndex": 0,
  "correctAnswer": "15",
  "hints": [
    "Clue 1: Hint about the core formula or theorem to apply.",
    "Clue 2: Deeper guidance on the next analytical step.",
    "Clue 3: The final hint before revealing the full math proof."
  ],
  "explanation": "A complete, beautifully detailed step-by-step mathematical or logical proof explaining how to solve this exact problem and why the correct answer is correct."
}

Ensure the questions are original, challenging, and strictly follow the syllabus. No programming questions for NSAT General.

2. If the user does not request a question, but is answering, discussing rules, or chatting:
- Speak directly, professionally, and encouragement as AptiTutor.
- Explain calculus concepts, arithmetic relative speed tricks, or Latin vocabulary roots in markdown.
- If they ask for help solving the active question, do NOT give the answer. Guide them to look at the "Hint Desk" clues or explain the next conceptual step.`;
}

// ----------------------------------------------------
// DYNAMIC DUAL MODEL ROUTERS (Direct Client REST)
// ----------------------------------------------------

// 1. Google Gemini Router (with quota-exhaustion stateful auto-rotation ring-buffer)
async function queryGeminiRouter(apiKeyStr, messages, isGeneral) {
    const keysArray = apiKeyStr.split(',').map(k => k.trim()).filter(Boolean);
    let lastError = null;
    
    // Read the current active key index from state (defaults to 0)
    let startIndex = AppState.apiSettings.geminiActiveIndex || 0;
    if (startIndex >= keysArray.length) startIndex = 0;
    
    // Cycle through all keys starting from the last known working key index
    for (let offset = 0; offset < keysArray.length; offset++) {
        const i = (startIndex + offset) % keysArray.length;
        const activeKey = keysArray[i];
        
        try {
            const systemText = buildSystemInstruction(isGeneral);
            
            // Format messages for Gemini REST API
            const contents = messages.map(msg => ({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: msg.content }]
            }));
            
            // Prepend system prompt to user prompt if single
            if (contents.length > 0) {
                contents[contents.length - 1].parts[0].text = `[SYSTEM INSTRUCTION: ${systemText}]\n\nStudent Query: ${contents[contents.length - 1].parts[0].text}`;
            }

            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${activeKey}`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents, generationConfig: { temperature: 0.7 } })
            });

            if (response.status === 429 || response.status === 403) {
                // Key rate limit or quota exceeded. Log warning in console and proceed to next key
                console.warn(`Gemini Key ${i + 1} exhausted (Status ${response.status}). Rotating to next key...`);
                throw new Error(`Key ${i+1} Quota Exhausted (Status ${response.status})`);
            }

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error?.message || "Gemini REST error");
            }

            const data = await response.json();
            const textResult = data.candidates[0].content.parts[0].text;
            
            // Success! Store this working key index in the state and persist to localStorage
            if (AppState.apiSettings.geminiActiveIndex !== i) {
                AppState.apiSettings.geminiActiveIndex = i;
                localStorage.setItem('aptiprep_api_settings', JSON.stringify(AppState.apiSettings));
                console.log(`Gemini Key ${i + 1} successfully verified as active. Index saved.`);
            }
            
            return textResult;
            
        } catch (err) {
            lastError = err;
            // Loop advances to try the next rotated index
        }
    }
    
    throw lastError || new Error("Gemini keys rotation failed.");
}

// 2. Groq Router
async function queryGroqRouter(apiKey, messages, isGeneral) {
    const systemPrompt = buildSystemInstruction(isGeneral);
    const apiMessages = [{ role: 'system', content: systemPrompt }, ...messages];
    
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: apiMessages,
            temperature: 0.7
        })
    });
    
    if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || "Groq completions error");
    }
    
    const data = await response.json();
    return data.choices[0].message.content;
}

// 3. Cerebras Router
async function queryCerebrasRouter(apiKey, messages, isGeneral) {
    const systemPrompt = buildSystemInstruction(isGeneral);
    const apiMessages = [{ role: 'system', content: systemPrompt }, ...messages];
    
    const response = await fetch('https://api.cerebras.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'llama-3.3-70b',
            messages: apiMessages,
            temperature: 0.7
        })
    });
    
    if (!response.ok) {
        throw new Error("Cerebras Completions endpoint error");
    }
    
    const data = await response.json();
    return data.choices[0].message.content;
}

// 4. Mistral Router
async function queryMistralRouter(apiKey, messages, isGeneral) {
    const systemPrompt = buildSystemInstruction(isGeneral);
    const apiMessages = [{ role: 'system', content: systemPrompt }, ...messages];
    
    const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'mistral-small-latest',
            messages: apiMessages,
            temperature: 0.7
        })
    });
    
    if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || "Mistral completions error");
    }
    
    const data = await response.json();
    return data.choices[0].message.content;
}

// 5. Hugging Face Router
async function queryHFRouter(apiKey, messages, isGeneral) {
    const systemPrompt = buildSystemInstruction(isGeneral);
    const apiMessages = [{ role: 'system', content: systemPrompt }, ...messages];
    
    const response = await fetch('https://router.huggingface.co/novita/v3/openai/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'meta-llama/llama-3.1-8b-instruct',
            messages: apiMessages,
            temperature: 0.7,
            max_tokens: 1000
        })
    });
    
    if (!response.ok) {
        throw new Error("Hugging Face Inference API completions error");
    }
    
    const data = await response.json();
    return data.choices[0].message.content;
}

// Robust LaTeX-safe JSON parser
function safeJsonParse(jsonStr) {
    // Escape raw LaTeX backslashes inside JSON string values
    const escaped = jsonStr.replace(/"(?:[^"\\]|\\.)*"/g, (match) => {
        return match.replace(/\\(?!")/g, '\\\\');
    });
    return JSON.parse(escaped);
}

// Normalizes parsed JSON keys and properties from various LLM response configurations
function normalizeParsedQuestion(q) {
    if (!q) return null;
    
    const normalized = {};
    for (const key in q) {
        // Strip underscores and non-alpha characters to normalize keys
        const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
        normalized[normalizedKey] = q[key];
    }
    
    const result = {
        id: q.id || normalized.id || `gen_${Math.floor(Math.random() * 100000)}`,
        category: q.category || normalized.category || "General",
        question: q.question || normalized.question || "",
        type: q.type || normalized.type || (q.choices || normalized.choices || normalized.options ? "mcq" : "integer"),
        choices: q.choices || normalized.choices || normalized.options || [],
        correctIndex: q.correctIndex !== undefined && q.correctIndex !== null ? q.correctIndex : (normalized.correctindex !== undefined && normalized.correctindex !== null ? normalized.correctindex : null),
        correctAnswer: q.correctAnswer !== undefined && q.correctAnswer !== null ? q.correctAnswer : (normalized.correctanswer !== undefined && normalized.correctanswer !== null ? normalized.correctanswer : (normalized.answer !== undefined && normalized.answer !== null ? normalized.answer : null)),
        hints: q.hints || normalized.hints || [],
        explanation: q.explanation || normalized.explanation || ""
    };
    
    // Safety check and type coercion
    if (result.correctIndex !== null) {
        result.correctIndex = parseInt(result.correctIndex);
    }
    if (result.correctAnswer !== null) {
        result.correctAnswer = result.correctAnswer.toString().trim();
    }
    
    return result;
}

// Robust JSON question extractor from LLM response strings
function parseDynamicQuestion(responseText) {
    if (!responseText) return null;
    
    let jsonCandidateText = responseText.trim();
    
    // Extract JSON string from code blocks if present
    if (jsonCandidateText.includes('```json')) {
        const jsonStart = jsonCandidateText.indexOf('```json') + 7;
        const jsonEnd = jsonCandidateText.indexOf('```', jsonStart);
        if (jsonEnd > jsonStart) {
            jsonCandidateText = jsonCandidateText.substring(jsonStart, jsonEnd).trim();
        }
    } else if (jsonCandidateText.includes('```')) {
        const jsonStart = jsonCandidateText.indexOf('```') + 3;
        const jsonEnd = jsonCandidateText.indexOf('```', jsonStart);
        if (jsonEnd > jsonStart) {
            jsonCandidateText = jsonCandidateText.substring(jsonStart, jsonEnd).trim();
        }
    }
    
    let parsedObj = null;
    
    // Try direct parsing
    if (jsonCandidateText.startsWith('{') && jsonCandidateText.endsWith('}')) {
        try {
            parsedObj = safeJsonParse(jsonCandidateText);
        } catch (err) {
            // Keep trying other methods below
        }
    }
    
    if (!parsedObj) {
        // Parse by finding the first '{' and last '}' (extremely resilient to leading/trailing markdown chatter)
        const startIdx = jsonCandidateText.indexOf('{');
        const endIdx = jsonCandidateText.lastIndexOf('}');
        if (startIdx >= 0 && endIdx > startIdx) {
            try {
                const subStr = jsonCandidateText.substring(startIdx, endIdx + 1);
                parsedObj = safeJsonParse(subStr);
            } catch (e2) {
                // Ignore
            }
        }
    }
    
    if (parsedObj) {
        return normalizeParsedQuestion(parsedObj);
    }
    
    return null;
}

// Helper formatting markdown characters to HTML tags
function formatMarkdown(text) {
    let formatted = text
        .replace(/\n/g, '<br>')
        .replace(/\\n/g, '<br>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`(.*?)`/g, '<code style="font-family: var(--font-mono); background: rgba(255,255,255,0.06); padding: 0.15rem 0.35rem; border-radius: 4px;">$1</code>');
    return formatted;
}


// Post-processes dynamic LLM question strings to correct math formatting and convert raw patterns into KaTeX LaTeX
function fixMathString(text) {
    if (!text) return text;
    let fixed = text;
    
    // 1. Normalize and restore backslashes for standard LaTeX keywords (handles missing, single, or duplicate backslashes)
    fixed = fixed.replace(/\\*frac\{/gi, '\\frac{');
    fixed = fixed.replace(/\\*lim_\{/gi, '\\lim_{');
    fixed = fixed.replace(/\\*to\s+(\d+)/gi, '\\to $1');
    
    // 2. Fix specific merged algebraic variables (e.g., if LLM generated them as plain text without braces)
    fixed = fixed.replace(/fracx\^2\s*-\s*4x\s*\+\s*3x\s*-\s*2/gi, '\\frac{x^2 - 4x + 3}{x - 2}');
    
    // 3. Fix missing limit backslashes and approaches notation (e.g. lim_{xto2} -> \lim_{x \to 2})
    fixed = fixed.replace(/lim_\{xto(\d+)\}/gi, '\\lim_{x \\to $1}');
    fixed = fixed.replace(/lim_\{x\s*to\s*(\d+)\}/gi, '\\lim_{x \\to $1}');
    fixed = fixed.replace(/xto\s*(\d+)/gi, 'x \\to $1');
    fixed = fixed.replace(/\\+to/gi, '\\to'); // Avoid double escaping for limit approaches

    // ── SQRT FIXES ────────────────────────────────────────────────────────────
    // 3a. "square root of <expr>" → $\sqrt{expr}$
    fixed = fixed.replace(/square\s+root\s+of\s+([a-zA-Z0-9\^\+\-\*\/\(\)\s\.]+?)(?=[,\.;\s]|$)/gi, (_, expr) => {
        return '$\\sqrt{' + expr.trim() + '}$';
    });

    // 3b. Plain text sqrt(<expr>) with nested parens → $\sqrt{expr}$
    fixed = fixed.replace(/\bsqrt\(([^()]*(?:\([^()]*\)[^()]*)*)\)/gi, (_, inner) => {
        return '$\\sqrt{' + inner.trim() + '}$';
    });

    // 3c. Bare LaTeX \sqrt{...} outside any $...$ delimiters → wrap in $...$
    fixed = fixed.replace(/(?<!\$)\\sqrt\{([^}]+)\}(?!\$)/g, (match) => {
        return '$' + match + '$';
    });

    // 3d. Bare LaTeX \sqrt x (no braces, single char) → $\sqrt{x}$
    fixed = fixed.replace(/(?<!\$)\\sqrt\s+([a-zA-Z0-9])(?![{$])/g, (_, ch) => {
        return '$\\sqrt{' + ch + '}$';
    });

    // 3e. √ symbol followed by expression → $\sqrt{expr}$
    fixed = fixed.replace(/√\(([^)]+)\)/g, (_, inner) => '$\\sqrt{' + inner.trim() + '}$');
    fixed = fixed.replace(/√([a-zA-Z0-9\^\+\-\.]+)/g, (_, ch) => '$\\sqrt{' + ch + '}$');
    // ── END SQRT FIXES ────────────────────────────────────────────────────────
    
    // 4. Auto-wrap unwrapped mathematical expressions outside $...$ in dollar signs
    const parts = fixed.split('$');
    for (let i = 0; i < parts.length; i += 2) {
        let part = parts[i];
        if (!part) continue;
        
        // Wrap contiguous limit and fraction blocks: e.g. \lim_{x \to 2} \frac{x^2 - 4x - 21}{x - 2}
        part = part.replace(/\\lim_\{[^{}]+\}\s*\\frac\{[^{}]+\}\{[^{}]+\}/g, '$&$');
        
        // Wrap individual fractions: \frac{a}{b}
        part = part.replace(/\\frac\{[^{}]+\}\{[^{}]+\}/g, '$&$');
        
        // Wrap individual limits: \lim_{x \to 2}
        part = part.replace(/\\lim_\{[^{}]+\}/g, '$&$');
        
        // Wrap standalone variable relations: e.g., f(x) = (x-7)(x+3)/(x-2) or x = 2 - 1 = 1 (stops at non-math spaces/words)
        part = part.replace(/\b([a-zA-Z]\([a-zA-Z]\)|[xXyYzZ])\s*=\s*([-+*/\(\)a-zA-Z0-9^]+(\s*[-+*/^=]\s*[-+*/\(\)a-zA-Z0-9^]+)*)/g, (eqMatch) => {
            if (/[-+*/^]|(\(\w+\))/.test(eqMatch)) {
                return '$' + eqMatch.trim() + '$';
            }
            return eqMatch;
        });

        parts[i] = part;
    }
    fixed = parts.join('$');
    
    // Clean up duplicate dollar signs from overlapping matches but preserve intentional double-dollars
    fixed = fixed.replace(/\${3,}/g, '$');
    
    return fixed;
}

// Serve question card inside chatbot feed
function servePracticeQuestion(q) {
    // 0. Alphanumeric ID sanitization to prevent special characters/spaces from breaking DOM queries
    if (!q.id) {
        q.id = `gen_${Math.floor(Math.random() * 100000)}`;
    } else {
        q.id = q.id.toString().trim().replace(/[^a-zA-Z0-9_-]/g, '');
    }

    // Client-side safeguard: Ensure MCQ questions always have exactly 4 choices
    if (q.type === 'mcq' && q.choices) {
        if (q.choices.length < 4) {
            const correctVal = q.choices[q.correctIndex] || '0';
            const numVal = parseFloat(correctVal);
            
            while (q.choices.length < 4) {
                let nextOption = '';
                if (!isNaN(numVal)) {
                    const offsets = [1, -1, 2, -2, 3, -3, 0];
                    for (const offset of offsets) {
                        const candidate = (numVal + offset).toString();
                        if (!q.choices.includes(candidate)) {
                            nextOption = candidate;
                            break;
                        }
                    }
                } 
                if (!nextOption) {
                    const fallbacks = ["None of these", "Cannot be determined", "Undefined", "Infinity", "1", "0"];
                    for (const fb of fallbacks) {
                        if (!q.choices.includes(fb)) {
                            nextOption = fb;
                            break;
                        }
                    }
                }
                if (!nextOption) {
                    nextOption = `Option ${String.fromCharCode(65 + q.choices.length)}`;
                }
                q.choices.push(nextOption);
            }
        }
    }

    // Sanitize and fix any math LaTeX typos dynamically
    if (q.question) q.question = fixMathString(q.question);
    if (q.explanation) q.explanation = fixMathString(q.explanation);
    if (q.hints) {
        q.hints = q.hints.map(hint => fixMathString(hint));
    }
    if (q.choices) {
        q.choices = q.choices.map(choice => fixMathString(choice));
    }

    AppState.chatbot.activeQuestion = q;
    AppState.chatbot.revealedHintsCount = 0;

    // Reset Hint desk DOM elements
    const emptyDesk = document.getElementById('hint-desk-empty');
    const activeDesk = document.getElementById('hint-desk-active');
    const hintBtn = document.getElementById('next-hint-btn');
    const hintBoxContainer = document.getElementById('hint-box-container');

    if (emptyDesk && activeDesk && hintBoxContainer && hintBtn) {
        emptyDesk.style.display = 'none';
        activeDesk.style.display = 'block';
        hintBtn.style.display = 'block';
        hintBtn.querySelector('span').textContent = 'Reveal Hint 1';
        hintBoxContainer.innerHTML = '';
    }

    // Create interactive card box directly in DOM
    const cardBox = document.createElement('div');
    cardBox.className = 'practice-card-box';
    cardBox.id = `practice-card-${q.id}`;

    if (q.type === 'mcq') {
        q.choices.forEach((choice, idx) => {
            const optBtn = document.createElement('button');
            optBtn.className = 'practice-mcq-option';
            optBtn.setAttribute('data-idx', idx);
            optBtn.innerHTML = `${String.fromCharCode(65 + idx)}. ${choice}`;
            
            // Direct event binding (immune to DOM race condition)
            optBtn.addEventListener('click', () => {
                submitPracticeAnswer(q.id, idx, optBtn);
            });
            
            cardBox.appendChild(optBtn);
        });
    } else {
        const wrapper = document.createElement('div');
        wrapper.className = 'practice-integer-wrapper';
        
        const inputField = document.createElement('input');
        inputField.type = 'text';
        inputField.className = 'practice-integer-input';
        inputField.id = `int-ans-${q.id}`;
        inputField.placeholder = "Enter answer (e.g. 15 or 1.5)...";
        inputField.required = true;
        inputField.style.borderRadius = '30px';
        
        const submitBtn = document.createElement('button');
        submitBtn.className = 'btn btn-primary btn-glow btn-sm practice-integer-submit-btn';
        submitBtn.style.borderRadius = '30px';
        submitBtn.textContent = 'Submit';
        
        // Direct event binding
        submitBtn.addEventListener('click', () => {
            submitPracticeAnswer(q.id, null, submitBtn);
        });
        
        inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitPracticeAnswer(q.id, null, submitBtn);
            }
        });
        
        wrapper.appendChild(inputField);
        wrapper.appendChild(submitBtn);
        cardBox.appendChild(wrapper);
    }

    // Practice Similar Concept drill button
    const drillBtn = document.createElement('button');
    drillBtn.className = 'btn btn-secondary drill-trigger-btn';
    drillBtn.style.borderRadius = '30px';
    drillBtn.innerHTML = `<i class="fa-solid fa-arrows-spin"></i> Practice Similar Concept`;
    drillBtn.addEventListener('click', triggerConceptDrill);
    cardBox.appendChild(drillBtn);

    appendChatBubble('bot', `
        <span class="badge" style="background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.08); color: white; margin-bottom: 0.6rem;">${q.category}</span>
        <br><strong>${q.question}</strong>
    `, cardBox);

    // Auto-alert user to see the scratchpad
    appendChatBubble('bot', `
        💡 <em>I've loaded active formula references and step-by-step clues inside the <strong>AptiScratchpad Hint Desk</strong> on your right! Feel free to scribble notes on the blackboard scratchpad.</em>
    `);
}

// Validate practice answers interactively
function submitPracticeAnswer(qId, selectedIdx, element) {
    try {
        const q = AppState.chatbot.activeQuestion;
        if (!q) {
            console.warn("No active chatbot question in state.");
            return;
        }
        
        // Auto-recovery: If qId is slightly different due to formatting, safely fallback to state ID
        if (q.id !== qId) {
            console.warn(`Question ID mismatch. Expected: ${q.id}, got: ${qId}. Auto-recovering.`);
            qId = q.id;
        }

        const cardBox = document.getElementById(`practice-card-${q.id}`);
        if (!cardBox) {
            console.warn(`Card box practice-card-${q.id} not found in DOM.`);
            return;
        }

        let isCorrect = false;
        let studentAnsText = '';

        if (q.type === 'mcq') {
            isCorrect = (selectedIdx === q.correctIndex);
            studentAnsText = String.fromCharCode(65 + selectedIdx) + '. ' + q.choices[selectedIdx];

            // Disable all options and highlight results
            const options = cardBox.querySelectorAll('.practice-mcq-option');
            options.forEach((opt, idx) => {
                opt.disabled = true;
                if (idx === q.correctIndex) {
                    opt.classList.add('opt-correct');
                } else if (idx === selectedIdx) {
                    opt.classList.add('opt-incorrect');
                }
            });
        } else {
            const inputVal = document.getElementById(`int-ans-${q.id}`);
            if (!inputVal) {
                console.warn(`Input element int-ans-${q.id} not found in DOM.`);
                return;
            }
            
            const ans = inputVal.value.trim();
            // Normalise comparisons (string-compare, lowercase, space-stripped)
            const normalizedAns = ans.toString().toLowerCase().replace(/\s+/g, '');
            const normalizedCorrect = (q.correctAnswer || '').toString().toLowerCase().replace(/\s+/g, '');
            
            isCorrect = (normalizedAns === normalizedCorrect);
            studentAnsText = ans;

            // Disable input and button
            inputVal.disabled = true;
            const submitBtn = cardBox.querySelector('.practice-integer-submit-btn');
            if (submitBtn) submitBtn.disabled = true;
        }

        // Trigger feedback bubble
        if (isCorrect) {
            appendChatBubble('bot', `
                🎉 <strong>Excellent job! That is correct.</strong><br><br>
                📖 <strong>Step-by-step Solution Proof:</strong><br>
                ${formatMarkdown(q.explanation || 'No step-by-step mathematical proof provided.')}
            `);
        } else {
            appendChatBubble('bot', `
                ❌ <strong>Incorrect (You entered: "${studentAnsText}").</strong> Don't worry! Review the step-by-step logic breakdown to master this concept:<br><br>
                📖 <strong>Step-by-step Solution Proof:</strong><br>
                ${formatMarkdown(q.explanation || 'No step-by-step mathematical proof provided.')}
            `);
        }

        // Automatically reveal all hints inside Hint Desk since question is complete
        revealAllRemainingHints();
    } catch (err) {
        console.error("Error in submitPracticeAnswer:", err);
        appendChatBubble('bot', `🔴 <strong>Interactive grading error:</strong> ${err.message}. Please retry or generate another question.`);
    }
}

// Reveal Clues incrementally
function revealNextHint() {
    const q = AppState.chatbot.activeQuestion;
    if (!q) return;

    const hintBoxContainer = document.getElementById('hint-box-container');
    const hintBtn = document.getElementById('next-hint-btn');
    if (!hintBoxContainer || !hintBtn) return;

    let count = AppState.chatbot.revealedHintsCount;

    if (count < q.hints.length) {
        // Switch scratchpad active tab to Hint Desk so they see it slide in!
        const hintTabBtn = document.getElementById('hint-desk-tab-btn');
        if (hintTabBtn) hintTabBtn.click();

        const hintCard = document.createElement('div');
        hintCard.className = 'hint-box';
        hintCard.innerHTML = `
            <div class="hint-box-title" style="color: var(--accent-blue);">Clue ${count + 1}</div>
            <div>${q.hints[count]}</div>
        `;
        // Find or create hint scroll spacer at the bottom
        let spacer = hintBoxContainer.querySelector('.hint-scroll-spacer');
        if (!spacer) {
            spacer = document.createElement('div');
            spacer.className = 'hint-scroll-spacer';
            spacer.style.height = '60px';
            spacer.style.minHeight = '60px';
            spacer.style.flexShrink = '0';
            hintBoxContainer.appendChild(spacer);
        }
        hintBoxContainer.insertBefore(hintCard, spacer);
        
        // Render math equations dynamically inside Hint Card
        if (window.renderMathInElement) {
            renderMathInElement(hintCard, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
            // Protect math equations from auto-translation mangling
            hintCard.querySelectorAll('.katex').forEach(el => {
                el.classList.add('notranslate');
                el.setAttribute('translate', 'no');
            });
        }
        
        // Trigger reflow to animate entrance transition
        setTimeout(() => hintCard.classList.add('show'), 50);

        AppState.chatbot.revealedHintsCount++;
        count++;

        // Update button text
        if (count === q.hints.length) {
            hintBtn.querySelector('span').textContent = 'Reveal Full Explanation';
        } else {
            hintBtn.querySelector('span').textContent = `Reveal Hint ${count + 1}`;
        }
        
        // Defer scroll adjustment to allow clue content layout/math compile
        setTimeout(() => {
            hintBoxContainer.scrollTop = hintBoxContainer.scrollHeight;
        }, 100);
    } else if (count === q.hints.length) {
        // Reveal full explanation card
        const explanationCard = document.createElement('div');
        explanationCard.className = 'hint-box';
        explanationCard.innerHTML = `
            <div class="hint-box-title" style="color: var(--accent-emerald);">Full Solution Proof</div>
            <div>${formatMarkdown(q.explanation)}</div>
        `;
        // Find or create hint scroll spacer at the bottom
        let spacer = hintBoxContainer.querySelector('.hint-scroll-spacer');
        if (!spacer) {
            spacer = document.createElement('div');
            spacer.className = 'hint-scroll-spacer';
            spacer.style.height = '60px';
            spacer.style.minHeight = '60px';
            spacer.style.flexShrink = '0';
            hintBoxContainer.appendChild(spacer);
        }
        hintBoxContainer.insertBefore(explanationCard, spacer);
        
        // Render math equations dynamically inside Explanation Card
        if (window.renderMathInElement) {
            renderMathInElement(explanationCard, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
            // Protect math equations from auto-translation mangling
            explanationCard.querySelectorAll('.katex').forEach(el => {
                el.classList.add('notranslate');
                el.setAttribute('translate', 'no');
            });
        }
        
        setTimeout(() => explanationCard.classList.add('show'), 50);
        hintBtn.style.display = 'none'; // hide trigger
        
        // Defer scroll adjustment to allow explanation math compile
        setTimeout(() => {
            hintBoxContainer.scrollTop = hintBoxContainer.scrollHeight;
        }, 100);
    }
}

// Automatically reveal all hints on completion
function revealAllRemainingHints() {
    const q = AppState.chatbot.activeQuestion;
    if (!q) return;

    const hintBoxContainer = document.getElementById('hint-box-container');
    const hintBtn = document.getElementById('next-hint-btn');
    if (!hintBoxContainer || !hintBtn) return;

    hintBtn.style.display = 'none'; // Hide button

    let count = AppState.chatbot.revealedHintsCount;
    for (let i = count; i < q.hints.length; i++) {
        const hintCard = document.createElement('div');
        hintCard.className = 'hint-box';
        hintCard.innerHTML = `
            <div class="hint-box-title" style="color: var(--accent-blue);">Clue ${i + 1}</div>
            <div>${q.hints[i]}</div>
        `;
        // Find or create hint scroll spacer at the bottom
        let spacer = hintBoxContainer.querySelector('.hint-scroll-spacer');
        if (!spacer) {
            spacer = document.createElement('div');
            spacer.className = 'hint-scroll-spacer';
            spacer.style.height = '60px';
            spacer.style.minHeight = '60px';
            spacer.style.flexShrink = '0';
            hintBoxContainer.appendChild(spacer);
        }
        hintBoxContainer.insertBefore(hintCard, spacer);
        
        // Render math equations dynamically inside Hint Card
        if (window.renderMathInElement) {
            renderMathInElement(hintCard, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
            // Protect math equations from auto-translation mangling
            hintCard.querySelectorAll('.katex').forEach(el => {
                el.classList.add('notranslate');
                el.setAttribute('translate', 'no');
            });
        }
        
        setTimeout(((card) => () => card.classList.add('show'))(hintCard), 50 * (i - count + 1));
    }

    // Append full explanation card
    setTimeout(() => {
        const explanationCard = document.createElement('div');
        explanationCard.className = 'hint-box';
        explanationCard.innerHTML = `
            <div class="hint-box-title" style="color: var(--accent-emerald);">Full Solution Proof</div>
            <div>${formatMarkdown(q.explanation)}</div>
        `;
        // Find or create hint scroll spacer at the bottom
        let spacer = hintBoxContainer.querySelector('.hint-scroll-spacer');
        if (!spacer) {
            spacer = document.createElement('div');
            spacer.className = 'hint-scroll-spacer';
            spacer.style.height = '60px';
            spacer.style.minHeight = '60px';
            spacer.style.flexShrink = '0';
            hintBoxContainer.appendChild(spacer);
        }
        hintBoxContainer.insertBefore(explanationCard, spacer);
        
        // Render math equations dynamically inside Explanation Card
        if (window.renderMathInElement) {
            renderMathInElement(explanationCard, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
            // Protect math equations from auto-translation mangling
            explanationCard.querySelectorAll('.katex').forEach(el => {
                el.classList.add('notranslate');
                el.setAttribute('translate', 'no');
            });
        }
        
        setTimeout(() => explanationCard.classList.add('show'), 50);
        
        // Defer scroll adjustment to allow batch clues math rendering
        setTimeout(() => {
            hintBoxContainer.scrollTop = hintBoxContainer.scrollHeight;
        }, 150);
    }, 50 * (q.hints.length - count + 1));
    
    AppState.chatbot.revealedHintsCount = q.hints.length;
}

// Concept-Drill Engine ("Practice Similar Concept" button)
function triggerConceptDrill() {
    const activeQ = AppState.chatbot.activeQuestion;
    if (!activeQ) return;
    
    appendChatBubble('user', `Solve a similar question practicing this exact concept.`);
    
    const typingId = showTypingIndicator();
    
    // Process response after animated delay
    setTimeout(async () => {
        removeTypingIndicator(typingId);
        
        const provider = AppState.apiSettings.activeProvider;
        const key = AppState.apiSettings.keys[provider];
        
        if (provider === 'mock' || !key) {
            // Offline drill routing - pulls another random question from same category
            const queryCategoryMap = {
                'math': QUESTION_BANK.math,
                'logic': QUESTION_BANK.logic,
                'verbal': QUESTION_BANK.verbal,
                'coding': QUESTION_BANK.coding
            };
            
            let matchedBank = QUESTION_BANK.math;
            if (activeQ.category.toLowerCase().includes('logic')) matchedBank = QUESTION_BANK.logic;
            else if (activeQ.category.toLowerCase().includes('verbal') || activeQ.category.toLowerCase().includes('english')) matchedBank = QUESTION_BANK.verbal;
            else if (activeQ.category.toLowerCase().includes('coding')) matchedBank = QUESTION_BANK.coding;
            
            // Pick a random matching category question
            const drillQ = matchedBank[Math.floor(Math.random() * matchedBank.length)];
            servePracticeQuestion(drillQ);
            return;
        }
        
        // Active LLM drill routing
        try {
            const prompt = `The student is currently solving this specific problem: 
"${activeQ.question}" (Category: ${activeQ.category}).
Generate a SIMILAR practice question testing the exact same conceptual formula, trick, or logical pattern, but with different parameters, values, or wordings. Respond STRICTLY in the matching JSON format.`;
            
            const chatMessages = [
                { role: 'user', content: prompt }
            ];
            
            const isGeneral = AppState.user && AppState.user.examValue === 'nsat-general';
            let responseText = '';
            
            switch (provider) {
                case 'gemini':
                    responseText = await queryGeminiRouter(key, chatMessages, isGeneral);
                    break;
                case 'groq':
                    responseText = await queryGroqRouter(key, chatMessages, isGeneral);
                    break;
                case 'cerebras':
                    responseText = await queryCerebrasRouter(key, chatMessages, isGeneral);
                    break;
                case 'mistral':
                    responseText = await queryMistralRouter(key, chatMessages, isGeneral);
                    break;
                case 'huggingface':
                    responseText = await queryHFRouter(key, chatMessages, isGeneral);
                    break;
            }
            
            const parsedQ = parseDynamicQuestion(responseText);
            if (parsedQ && parsedQ.id && parsedQ.question) {
                servePracticeQuestion(parsedQ);
            } else {
                appendChatBubble('bot', formatMarkdown(responseText));
            }
            
        } catch (err) {
            let suggestionText = '';
            const errMsg = err.message.toLowerCase();
            if (errMsg.includes('quota') || errMsg.includes('limit') || errMsg.includes('429') || errMsg.includes('403') || errMsg.includes('credit') || errMsg.includes('balance')) {
                suggestionText = `<br><br>💡 <strong>Pro-Tip:</strong> Your Groq API key quota appears to be exhausted or rate-limited. Go to the <strong>API Settings</strong> tab, unlock with passcode <strong>0000</strong>, and switch your provider to <strong>Google Gemini (Gemini 1.5 Flash)</strong> (which auto-rotates across 4 preloaded keys for maximum uptime!) or <strong>Cerebras</strong>.`;
            }
            appendChatBubble('bot', `
                🔴 <strong>Concept drilling failed:</strong> ${err.message}.${suggestionText}<br><br>Loading an offline practice resource...
            `);
            // Graceful fallback to offline
            const randQ = QUESTION_BANK.math[Math.floor(Math.random() * QUESTION_BANK.math.length)];
            servePracticeQuestion(randQ);
        }
    }, 1000);
}
window.triggerConceptDrill = triggerConceptDrill;

// Fullscreen Simulator HUD event state
let hudListenersBound = false;
function setupSimulatorHudListenersOnce() {
    if (hudListenersBound) return;
    hudListenersBound = true;
    
    document.getElementById('hud-prev-btn').addEventListener('click', prevHudQuestion);
    document.getElementById('hud-next-btn').addEventListener('click', nextHudQuestion);
    document.getElementById('hud-flag-btn').addEventListener('click', toggleHudFlag);
    document.getElementById('hud-submit-btn').addEventListener('click', () => submitHudExam(false));
    document.getElementById('results-exit-btn').addEventListener('click', exitHudSimulator);
    document.getElementById('hud-scratchpad-clear-btn').addEventListener('click', () => {
        const scratchText = document.getElementById('hud-scratchpad-text');
        if (scratchText) scratchText.value = '';
    });
}

function startTimerInterval() {
    AppState.simulator.timerInterval = setInterval(() => {
        AppState.simulator.timeLeft--;
        updateCountdownDisplay();
        if (AppState.simulator.timeLeft <= 0) {
            submitHudExam(true); // Forced submission when timer hits zero!
        }
    }, 1000);
}

function updateCountdownDisplay() {
    const clock = document.getElementById('hud-countdown-clock');
    if (!clock) return;
    const hours = Math.floor(AppState.simulator.timeLeft / 3600);
    const minutes = Math.floor((AppState.simulator.timeLeft % 3600) / 60);
    const seconds = AppState.simulator.timeLeft % 60;
    
    const pad = (num) => num < 10 ? `0${num}` : num;
    clock.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function triggerStartExam(examType) {
    const examData = MOCK_EXAMS_DATABASE[examType];
    if (!examData) return;
    
    AppState.simulator.isActive = true;
    AppState.simulator.examType = examType;
    AppState.simulator.questions = [...examData.questions];
    AppState.simulator.currentIndex = 0;
    AppState.simulator.answers = {};
    AppState.simulator.flags = {};
    AppState.simulator.visited = { 0: true }; // First question visited
    AppState.simulator.timeLeft = examData.duration;
    AppState.simulator.startTime = new Date();
    
    document.body.classList.add('simulator-active');
    
    const hud = document.getElementById('simulator-fullscreen-hud');
    if (hud) {
        hud.style.display = 'flex';
    }
    
    const titleEl = document.getElementById('hud-exam-title');
    if (titleEl) {
        titleEl.textContent = examData.title;
    }
    
    const padText = document.getElementById('hud-scratchpad-text');
    if (padText) {
        padText.value = '';
    }
    
    setupSimulatorHudListenersOnce();
    
    updateCountdownDisplay();
    startTimerInterval();
    
    renderHudQuestion();
}

function renderHudQuestion() {
    const sim = AppState.simulator;
    const qIndex = sim.currentIndex;
    const q = sim.questions[qIndex];
    if (!q) return;
    
    const numLabel = document.getElementById('hud-question-num-label');
    const catLabel = document.getElementById('hud-question-cat-label');
    const promptText = document.getElementById('hud-question-prompt-text');
    
    if (numLabel) numLabel.textContent = `Question ${qIndex + 1} of ${sim.questions.length}`;
    if (catLabel) catLabel.textContent = q.category;
    if (promptText) promptText.textContent = q.question;
    
    const answersArea = document.getElementById('hud-answers-area');
    if (!answersArea) return;
    answersArea.innerHTML = '';
    
    if (q.type === 'mcq') {
        const savedAnswer = sim.answers[q.id];
        q.choices.forEach((choice, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isChecked = savedAnswer === idx ? 'checked' : '';
            const optionHTML = `
                <label class="hud-option-label" onclick="selectHudMcqOption(${idx})">
                    <input type="radio" name="hud-option" class="hud-option-input" value="${idx}" ${isChecked}>
                    <div class="hud-option-circle">${letter}</div>
                    <span class="hud-option-text">${choice}</span>
                </label>
            `;
            answersArea.innerHTML += optionHTML;
        });
    } 
    else if (q.type === 'integer') {
        const savedAnswer = sim.answers[q.id] || '';
        const keypadHTML = `
            <div class="hud-integer-wrapper">
                <input type="text" class="hud-integer-input-field" id="hud-integer-field" value="${savedAnswer}" readonly placeholder="Type or click numbers...">
                <div class="hud-keypad">
                    <button class="hud-key-btn" onclick="appendKeypadDigit('1')">1</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('2')">2</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('3')">3</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('4')">4</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('5')">5</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('6')">6</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('7')">7</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('8')">8</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('9')">9</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('-')">-</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('0')">0</button>
                    <button class="hud-key-btn" onclick="appendKeypadDigit('.')">.</button>
                    <button class="hud-key-btn" style="grid-column: span 1.5; color: var(--accent-rose);" onclick="clearKeypad()">Clear</button>
                    <button class="hud-key-btn" style="grid-column: span 1.5; color: var(--accent-cyan);" onclick="backspaceKeypad()">⌫</button>
                </div>
            </div>
        `;
        answersArea.innerHTML = keypadHTML;
    }
    
    const flagBtn = document.getElementById('hud-flag-btn');
    if (flagBtn) {
        if (sim.flags[q.id]) {
            flagBtn.innerHTML = '<i class="fa-solid fa-flag" style="color: var(--accent-purple);"></i> Flagged';
            flagBtn.style.borderColor = 'var(--accent-purple)';
            flagBtn.style.color = '#C084FC';
        } else {
            flagBtn.innerHTML = '<i class="fa-regular fa-flag"></i> Flag Question';
            flagBtn.style.borderColor = '';
            flagBtn.style.color = '';
        }
    }
    
    renderHudMatrix();
    
    // Render dynamic math LaTeX blocks if KaTeX is loaded
    if (window.renderMathInElement) {
        const hudEl = document.getElementById('simulator-fullscreen-hud');
        if (hudEl) {
            renderMathInElement(hudEl, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
            // Protect simulator HUD math equations from auto-translation corruption
            hudEl.querySelectorAll('.katex').forEach(el => {
                el.classList.add('notranslate');
                el.setAttribute('translate', 'no');
            });
        }
    }
}

function selectHudMcqOption(optIndex) {
    const sim = AppState.simulator;
    const q = sim.questions[sim.currentIndex];
    sim.answers[q.id] = optIndex;
    
    const inputs = document.querySelectorAll('.hud-option-input');
    inputs.forEach((input, idx) => {
        input.checked = (idx === optIndex);
    });
    
    renderHudMatrix();
}

function appendKeypadDigit(val) {
    const sim = AppState.simulator;
    const q = sim.questions[sim.currentIndex];
    const field = document.getElementById('hud-integer-field');
    if (!field) return;
    
    let currentVal = field.value;
    if (val === '-') {
        if (currentVal.startsWith('-')) {
            currentVal = currentVal.substring(1);
        } else {
            currentVal = '-' + currentVal;
        }
    } 
    else if (val === '.') {
        if (!currentVal.includes('.')) {
            currentVal += '.';
        }
    } 
    else {
        currentVal += val;
    }
    
    field.value = currentVal;
    sim.answers[q.id] = currentVal;
    
    renderHudMatrix();
}

function clearKeypad() {
    const sim = AppState.simulator;
    const q = sim.questions[sim.currentIndex];
    const field = document.getElementById('hud-integer-field');
    if (!field) return;
    
    field.value = '';
    delete sim.answers[q.id];
    
    renderHudMatrix();
}

function backspaceKeypad() {
    const sim = AppState.simulator;
    const q = sim.questions[sim.currentIndex];
    const field = document.getElementById('hud-integer-field');
    if (!field) return;
    
    let currentVal = field.value;
    if (currentVal.length > 0) {
        currentVal = currentVal.substring(0, currentVal.length - 1);
    }
    
    field.value = currentVal;
    if (currentVal === '') {
        delete sim.answers[q.id];
    } else {
        sim.answers[q.id] = currentVal;
    }
    
    renderHudMatrix();
}

function toggleHudFlag() {
    const sim = AppState.simulator;
    const q = sim.questions[sim.currentIndex];
    
    sim.flags[q.id] = !sim.flags[q.id];
    
    const flagBtn = document.getElementById('hud-flag-btn');
    if (flagBtn) {
        if (sim.flags[q.id]) {
            flagBtn.innerHTML = '<i class="fa-solid fa-flag" style="color: var(--accent-purple);"></i> Flagged';
            flagBtn.style.borderColor = 'var(--accent-purple)';
            flagBtn.style.color = '#C084FC';
        } else {
            flagBtn.innerHTML = '<i class="fa-regular fa-flag"></i> Flag Question';
            flagBtn.style.borderColor = '';
            flagBtn.style.color = '';
        }
    }
    
    renderHudMatrix();
}

function renderHudMatrix() {
    const sim = AppState.simulator;
    const container = document.getElementById('hud-matrix-container');
    if (!container) return;
    
    container.innerHTML = '';
    
    sim.questions.forEach((q, idx) => {
        let classes = 'hud-circle';
        if (sim.currentIndex === idx) {
            classes += ' active';
        }
        
        const isFlagged = sim.flags[q.id];
        const isAnswered = sim.answers[q.id] !== undefined;
        const isVisited = sim.visited[idx];
        
        if (isFlagged) {
            classes += ' flagged';
        }
        
        if (isAnswered) {
            classes += ' answered';
        } else if (isVisited && sim.currentIndex !== idx) {
            classes += ' visited-unanswered';
        } else if (!isVisited) {
            classes += ' unvisited';
        }
        
        container.innerHTML += `
            <div class="${classes}" onclick="jumpToHudQuestion(${idx})">
                ${idx + 1}
            </div>
        `;
    });
}

function prevHudQuestion() {
    const sim = AppState.simulator;
    if (sim.currentIndex > 0) {
        sim.currentIndex--;
        sim.visited[sim.currentIndex] = true;
        renderHudQuestion();
    }
}

function nextHudQuestion() {
    const sim = AppState.simulator;
    if (sim.currentIndex < sim.questions.length - 1) {
        sim.currentIndex++;
        sim.visited[sim.currentIndex] = true;
        renderHudQuestion();
    }
}

function jumpToHudQuestion(idx) {
    const sim = AppState.simulator;
    if (idx >= 0 && idx < sim.questions.length) {
        sim.currentIndex = idx;
        sim.visited[idx] = true;
        renderHudQuestion();
    }
}

function submitHudExam(forced = false) {
    const sim = AppState.simulator;
    if (!sim.isActive) return;
    
    if (!forced) {
        const unansweredCount = sim.questions.filter(q => sim.answers[q.id] === undefined).length;
        if (unansweredCount > 0) {
            const confirmSubmit = confirm(`You have ${unansweredCount} unanswered questions left. Are you sure you want to submit the exam?`);
            if (!confirmSubmit) return;
        } else {
            const confirmSubmit = confirm("Are you sure you want to submit your exam and view your analytics report?");
            if (!confirmSubmit) return;
        }
    }
    
    clearInterval(sim.timerInterval);
    sim.timerInterval = null;
    
    let totalScore = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;
    
    let mathCorrect = 0, mathTotal = 0;
    let logicCorrect = 0, logicTotal = 0;
    let verbalCorrect = 0, verbalTotal = 0;
    
    let reviewHTML = '';
    
    sim.questions.forEach((q, idx) => {
        const userAnswer = sim.answers[q.id];
        let isCorrect = false;
        let isUnanswered = userAnswer === undefined;
        
        let displayUserAns = isUnanswered ? 'Skipped' : userAnswer;
        let displayCorrectAns = '';
        
        if (q.type === 'mcq') {
            displayCorrectAns = q.choices[q.correctIndex];
            if (!isUnanswered) {
                displayUserAns = q.choices[userAnswer];
                if (userAnswer === q.correctIndex) {
                    isCorrect = true;
                }
            }
        } else {
            displayCorrectAns = q.correctAnswer;
            if (!isUnanswered) {
                if (userAnswer.trim() === q.correctAnswer.trim()) {
                    isCorrect = true;
                }
            }
        }
        
        if (isUnanswered) {
            skippedCount++;
        } else if (isCorrect) {
            correctCount++;
            totalScore += 4;
        } else {
            incorrectCount++;
            totalScore += (sim.examType === 'nsat' ? -1 : 0);
        }
        
        const isMath = q.category.toLowerCase().includes('math');
        const isLogic = q.category.toLowerCase().includes('logic');
        const isVerbal = q.category.toLowerCase().includes('english') || q.category.toLowerCase().includes('verbal');
        
        if (isMath) {
            mathTotal++;
            if (isCorrect) mathCorrect++;
        } else if (isLogic) {
            logicTotal++;
            if (isCorrect) logicCorrect++;
        } else if (isVerbal) {
            verbalTotal++;
            if (isCorrect) verbalCorrect++;
        }
        
        let statusBadgeClass = 'status-unanswered';
        let statusText = 'Skipped (0 pts)';
        let borderGlowStyle = '';
        
        if (isCorrect) {
            statusBadgeClass = 'status-correct';
            statusText = 'Correct (+4 pts)';
            borderGlowStyle = 'border-color: rgba(16,185,129,0.2); box-shadow: inset 0 0 15px rgba(16,185,129,0.03);';
        } else if (!isUnanswered) {
            statusBadgeClass = 'status-incorrect';
            statusText = sim.examType === 'nsat' ? 'Incorrect (-1 pt)' : 'Incorrect (0 pts)';
            borderGlowStyle = 'border-color: rgba(244,63,94,0.2); box-shadow: inset 0 0 15px rgba(244,63,94,0.03);';
        }
        
        reviewHTML += `
            <div class="review-item" style="${borderGlowStyle}">
                <div class="review-item-header">
                    <span class="review-item-title">${q.category} &bull; Question ${idx + 1}</span>
                    <span class="review-status-badge ${statusBadgeClass}">${statusText}</span>
                </div>
                <div class="review-prompt">${q.question}</div>
                <div class="review-selections-box">
                    <div class="review-sel-row">Your Selection: <strong>${displayUserAns}</strong></div>
                    <div class="review-sel-row">Correct Answer: <strong>${displayCorrectAns}</strong></div>
                </div>
                <div class="review-explanation-box">
                    <strong>Solution Derivation Proof:</strong>\n\n${q.explanation}
                </div>
            </div>
        `;
    });
    
    const listEl = document.getElementById('solutions-review-list');
    if (listEl) {
        listEl.innerHTML = reviewHTML;
        
        // Render math equations dynamically inside the review desk
        if (window.renderMathInElement) {
            renderMathInElement(listEl, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
            // Protect math from browser auto-translation corruption
            listEl.querySelectorAll('.katex').forEach(el => {
                el.classList.add('notranslate');
                el.setAttribute('translate', 'no');
            });
        }
    }
    
    const maxPossiblePoints = sim.questions.length * 4;
    document.getElementById('res-score-value').textContent = `${totalScore}/${maxPossiblePoints}`;
    document.getElementById('res-total-possible').textContent = sim.examType === 'nsat' ? 'Newton NSAT Score' : 'Scaler NSET Score';
    
    const overallPct = Math.round((correctCount / sim.questions.length) * 100);
    document.getElementById('res-accuracy-rate').textContent = `${overallPct}%`;
    
    const endTime = new Date();
    const elapsedSeconds = Math.round((endTime - sim.startTime) / 1000);
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    const remSeconds = elapsedSeconds % 60;
    document.getElementById('res-time-elapsed').textContent = `${elapsedMinutes}m ${remSeconds}s`;
    
    const calculatedPercentile = Math.min(99.9, Math.round((correctCount / sim.questions.length) * 98.4 * 10) / 10);
    document.getElementById('res-percentile').textContent = `${calculatedPercentile}th`;
    
    const setRingPct = (elementId, labelId, correct, total) => {
        const bar = document.getElementById(elementId);
        const text = document.getElementById(labelId);
        if (!bar || !text) return;
        
        const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
        text.textContent = `${pct}%`;
        
        const offset = 201 - (pct / 100) * 201;
        bar.style.strokeDasharray = '201';
        bar.style.strokeDashoffset = offset;
    };
    
    setRingPct('ring-math-svg', 'ring-math-pct', mathCorrect, mathTotal);
    setRingPct('ring-logic-svg', 'ring-logic-pct', logicCorrect, logicTotal);
    setRingPct('ring-verbal-svg', 'ring-verbal-pct', verbalCorrect, verbalTotal);
    
    if (AppState.user) {
        AppState.user.completedMocks = (AppState.user.completedMocks || 0) + 1;
        AppState.user.streak = (AppState.user.streak || 0) + 1;
        localStorage.setItem('aptiprep_user', JSON.stringify(AppState.user));
    }
    
    const dayStr = "28";
    const dateKey = `2026-05-${dayStr}`;
    const levelClass = overallPct >= 90 ? 'level-high' : (overallPct >= 60 ? 'level-mid' : 'level-low');
    
    SCORE_DATA[dateKey] = {
        score: `${totalScore}/${maxPossiblePoints}`,
        pct: `${overallPct}%`,
        correct: correctCount,
        incorrect: incorrectCount,
        type: sim.examType === 'nsat' ? 'NSAT General Mock' : 'NSET Scaler Mock',
        time: `${elapsedMinutes}m ${remSeconds}s`,
        level: levelClass
    };
    
    const hud = document.getElementById('simulator-fullscreen-hud');
    if (hud) hud.style.display = 'none';
    
    const resPanel = document.getElementById('simulator-results-panel');
    if (resPanel) resPanel.style.display = 'block';
}

function exitHudSimulator() {
    AppState.simulator.isActive = false;
    document.body.classList.remove('simulator-active');
    
    const resPanel = document.getElementById('simulator-results-panel');
    if (resPanel) resPanel.style.display = 'none';
    
    switchTab('dashboard', document.querySelector('.sidebar-nav li:first-child'));
}

// Expose click triggers globally to window
window.triggerStartExam = triggerStartExam;
window.selectHudMcqOption = selectHudMcqOption;
window.appendKeypadDigit = appendKeypadDigit;
window.clearKeypad = clearKeypad;
window.backspaceKeypad = backspaceKeypad;
window.jumpToHudQuestion = jumpToHudQuestion;
window.submitPracticeAnswer = submitPracticeAnswer;
window.showScorecardModal = showScorecardModal;

// Quick action chips click handler
function triggerQuickAction(actionText) {
    const inputField = document.getElementById('chat-input-text');
    if (inputField) {
        inputField.value = actionText;
        handleChatSend();
    }
}
window.triggerQuickAction = triggerQuickAction;

