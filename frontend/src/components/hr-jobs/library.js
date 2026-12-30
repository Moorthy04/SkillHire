/**
 * A small built-in question library, so a test can be put together in a minute.
 * Every question is copied into the round, where it can be edited like any other.
 */

const LETTERS = "abcdefgh";

function choice(body, options, answer, marks = 1) {
  const answers = Array.isArray(answer) ? answer : [answer];
  return {
    kind: answers.length > 1 ? "mcq_multi" : "mcq_single",
    title: "",
    body,
    options: options.map((text, i) => ({ id: LETTERS[i], text })),
    correct_options: answers.map((i) => LETTERS[i]),
    marks: String(marks),
    negative_marks: "0",
    languages: [],
    starter_code: {},
    time_limit_seconds: 5,
    test_cases: [],
  };
}

const PY_READ_LINE = "line = input()\n\n# Write your solution here\n";
const JS_READ_ALL = "const input = require('fs').readFileSync(0, 'utf8');\n\n// Write your solution here\n";

function coding(title, body, cases, starter = {}) {
  return {
    kind: "coding",
    title,
    body,
    options: [],
    correct_options: [],
    marks: "10",
    negative_marks: "0",
    languages: ["python", "javascript"],
    starter_code: { python: starter.python ?? PY_READ_LINE, javascript: starter.javascript ?? JS_READ_ALL },
    time_limit_seconds: 5,
    test_cases: cases.map(([input, expected_output, is_sample]) => ({
      input,
      expected_output,
      is_sample: !!is_sample,
      weight: 1,
    })),
  };
}

export const LIBRARY = [
  {
    key: "quant",
    label: "Quantitative aptitude",
    questions: [
      choice("What is 15% of 240?", ["36", "32", "38", "42"], 0),
      choice("A shirt marked ₹800 is sold at a 15% discount. What is the selling price?", ["₹640", "₹700", "₹680", "₹720"], 2),
      choice("A car covers 180 km in 3 hours. At the same speed, how far does it go in 5 hours?", ["250 km", "280 km", "320 km", "300 km"], 3),
      choice("Boys and girls in a class are in the ratio 3:2. If there are 40 students, how many are girls?", ["12", "16", "18", "24"], 1),
      choice("What is the compound interest on ₹10,000 at 10% a year for 2 years?", ["₹2,000", "₹2,200", "₹1,900", "₹2,100"], 3),
      choice("Pipe A fills a tank in 6 hours and pipe B in 3 hours. Together, they fill it in:", ["2 hours", "1.5 hours", "2.5 hours", "4.5 hours"], 0),
      choice("What is the average of 4, 8, 12, 16 and 20?", ["10", "14", "12", "15"], 2),
      choice("A number increased by 25% gives 150. What is the number?", ["112.5", "120", "125", "130"], 1),
    ],
  },
  {
    key: "logic",
    label: "Logical reasoning",
    questions: [
      choice("What comes next: 3, 9, 27, 81, ?", ["162", "243", "324", "216"], 1),
      choice("All bloops are razzies and all razzies are lazzies. So all bloops are definitely:", ["Lazzies", "Not lazzies", "Razzies but not lazzies", "None of these"], 0),
      choice("Which word is the odd one out?", ["Apple", "Mango", "Banana", "Carrot"], 3),
      choice("If FRIEND is written as GSJFOE, how is CANDLE written?", ["DBOEMF", "DCOEMF", "DBPEMF", "ECOEMF"], 0),
      choice("A is B's brother. B is C's sister. C is D's father. How is A related to D?", ["Father", "Uncle", "Brother", "Grandfather"], 1),
      choice("You face north, turn right, turn right again, then turn left. Which way do you face now?", ["North", "South", "East", "West"], 2),
      choice("What comes next: A, C, F, J, O, ?", ["T", "V", "S", "U"], 3),
      choice("In a row of 25 students, Ravi is 9th from the left. What is his position from the right?", ["17th", "16th", "18th", "15th"], 0),
    ],
  },
  {
    key: "verbal",
    label: "Verbal ability",
    questions: [
      choice("Which word is closest in meaning to “abundant”?", ["Scarce", "Plentiful", "Tiny", "Rare"], 1),
      choice("Which word means the opposite of “transparent”?", ["Opaque", "Clear", "Obvious", "Bright"], 0),
      choice("Which word is spelled correctly?", ["Accomodate", "Acommodate", "Accommodate", "Acomodate"], 2),
      choice("Fill in the blank: She has worked here ___ 2019.", ["for", "since", "from", "by"], 1),
      choice("Which sentence is correct?", ["Neither of them are ready.", "Neither of them were ready.", "Neither of them be ready.", "Neither of them is ready."], 3),
      choice("“To break the ice” means:", ["To start a conversation in an awkward situation", "To cause trouble", "To cool a drink", "To end a friendship"], 0),
      choice("Complete the sentence: The manager asked us to ___ the report by Friday.", ["submits", "submitting", "submit", "submitted"], 2),
      choice("Which word is a synonym of “meticulous”?", ["Careless", "Careful", "Hasty", "Rough"], 1),
    ],
  },
  {
    key: "basics",
    label: "Programming basics",
    questions: [
      choice("What is the time complexity of binary search on a sorted array?", ["O(n)", "O(log n)", "O(n log n)", "O(1)"], 1),
      choice("Which data structure works on the last in, first out principle?", ["Queue", "Linked list", "Stack", "Tree"], 2),
      choice("What does the HTTP status code 404 mean?", ["Not found", "Server error", "Unauthorised", "Redirect"], 0),
      choice("Which of these is not a primitive type in Java?", ["int", "boolean", "String", "char"], 2),
      choice("Which sorting algorithm is O(n log n) even in the worst case?", ["Quick sort", "Bubble sort", "Merge sort", "Insertion sort"], 2),
      choice("Which of these protect against SQL injection? Select all that apply.", ["Parameterised queries", "Escaping input with the database driver", "Joining user input into the SQL string", "An ORM's query builder"], [0, 1, 3], 2),
      choice("Which Git command creates a new branch and switches to it?", ["git branch new", "git merge new", "git init new", "git checkout -b new"], 3),
      choice("What does API stand for?", ["Application Programming Interface", "Automated Program Integration", "Application Process Interaction", "Advanced Programming Instruction"], 0),
    ],
  },
  {
    key: "python",
    label: "Python",
    questions: [
      choice("What does len([1, [2, 3], 4]) return?", ["3", "4", "2", "An error"], 0),
      choice("Which of these types are immutable? Select all that apply.", ["list", "tuple", "str", "dict"], [1, 2], 2),
      choice("What does print(2 ** 3 ** 2) print?", ["64", "512", "36", "81"], 1),
      choice("What does \"abc\"[::-1] evaluate to?", ["\"cba\"", "\"abc\"", "\"bca\"", "An error"], 0),
      choice("What is [x * 2 for x in range(3)]?", ["[2, 4, 6]", "[0, 1, 2, 0, 1, 2]", "[0, 2, 4]", "[1, 2, 3]"], 2),
      choice("What happens when you read a missing key with d[\"x\"]?", ["It returns None", "It returns an empty string", "It adds the key", "It raises KeyError"], 3),
      choice("Which built-in gives both the index and the value while looping?", ["enumerate", "zip", "range", "map"], 0),
      choice("What does bool([]) return?", ["True", "False", "None", "An error"], 1),
    ],
  },
  {
    key: "javascript",
    label: "JavaScript",
    questions: [
      choice("What does typeof null return?", ["\"null\"", "\"object\"", "\"undefined\"", "\"number\""], 1),
      choice("Which keyword declares a block-scoped variable that can be reassigned?", ["var", "const", "let", "static"], 2),
      choice("What is 0.1 + 0.2 === 0.3?", ["false", "true", "undefined", "A TypeError"], 0),
      choice("Which array methods return a new array without changing the original? Select all that apply.", ["map", "filter", "push", "splice"], [0, 1], 2),
      choice("What does [1, 2, 3].includes(2) return?", ["1", "false", "true", "2"], 2),
      choice("What does console.log(1 + \"2\") print?", ["3", "NaN", "A TypeError", "12"], 3),
      choice("Which statement about === is true?", ["It converts types before comparing", "It compares value and type without converting", "It only compares objects", "It assigns a value"], 1),
      choice("What does await do inside an async function?", ["Pauses the function until the promise settles", "Blocks the whole program", "Starts a new thread", "Cancels the promise"], 0),
    ],
  },
  {
    key: "sql",
    label: "SQL",
    questions: [
      choice("Which clause filters rows after grouping?", ["WHERE", "HAVING", "ORDER BY", "LIMIT"], 1),
      choice("Which join returns only rows that match in both tables?", ["LEFT JOIN", "FULL OUTER JOIN", "INNER JOIN", "CROSS JOIN"], 2),
      choice("Which command removes every row but keeps the table?", ["DROP TABLE", "DELETE TABLE", "TRUNCATE TABLE", "REMOVE TABLE"], 2),
      choice("What does COUNT(*) count?", ["All rows", "Non-null values in the first column", "Distinct rows", "Columns"], 0),
      choice("Which constraint stops a column from holding duplicate values?", ["NOT NULL", "CHECK", "DEFAULT", "UNIQUE"], 3),
      choice("Which of these are aggregate functions? Select all that apply.", ["SUM", "AVG", "UPPER", "MAX"], [0, 1, 3], 2),
      choice("What does an index mainly speed up?", ["Inserts", "Reads that filter or sort", "Backups", "Schema changes"], 1),
      choice("Which keyword sorts results from highest to lowest?", ["DESC", "ASC", "SORT", "TOP"], 0),
    ],
  },
  {
    key: "dsa",
    label: "Data structures",
    questions: [
      choice("Which data structure gives O(1) average lookup by key?", ["Array", "Hash table", "Linked list", "Binary heap"], 1),
      choice("Breadth-first search uses which data structure?", ["Stack", "Heap", "Queue", "Trie"], 2),
      choice("A binary tree of height 3 (the root is at height 0) can hold at most how many nodes?", ["7", "8", "15", "16"], 2),
      choice("Which traversal of a binary search tree visits keys in sorted order?", ["In-order", "Pre-order", "Post-order", "Level-order"], 0),
      choice("What is the worst-case time to search an unbalanced binary search tree of n nodes?", ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 2),
      choice("Which of these sorting algorithms are stable? Select all that apply.", ["Merge sort", "Insertion sort", "Heap sort", "Selection sort"], [0, 1], 2),
      choice("Dijkstra's algorithm can give wrong answers on graphs with:", ["Undirected edges", "Cycles", "Disconnected parts", "Negative edge weights"], 3),
      choice("Where is the smallest element in a min-heap?", ["The last leaf", "The root", "A random position", "The left-most leaf"], 1),
    ],
  },
  {
    key: "coding",
    label: "Coding problems",
    questions: [
      coding(
        "Reverse the words",
        "Read one line of text and print its words in reverse order, separated by single spaces.\n\nInput: one line.\nOutput: the words in reverse order.",
        [
          ["hello world", "world hello", true],
          ["  the sky  is blue ", "blue is sky the"],
          ["solo", "solo"],
        ],
      ),
      coding(
        "FizzBuzz",
        "Read n and print the numbers 1 to n, one per line. For multiples of 3 print Fizz, for multiples of 5 print Buzz, and for multiples of both print FizzBuzz.\n\nInput: one integer n.\nOutput: n lines.",
        [
          ["5", "1\n2\nFizz\n4\nBuzz", true],
          ["15", "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz"],
          ["1", "1"],
        ],
        { python: "n = int(input())\n\n# Write your solution here\n" },
      ),
      coding(
        "Second largest",
        "Read n integers and print the second largest distinct value. Print -1 if there isn't one.\n\nInput: n on the first line, then n integers on the second.\nOutput: one integer.",
        [
          ["5\n2 7 4 7 1", "4", true],
          ["3\n5 5 5", "-1"],
          ["4\n-1 -3 -2 -5", "-2"],
        ],
        { python: "n = int(input())\nnums = list(map(int, input().split()))\n\n# Write your solution here\n" },
      ),
      coding(
        "Anagram check",
        "Read two lines. Print YES if they are anagrams of each other, ignoring case and spaces, otherwise NO.\n\nInput: two lines of text.\nOutput: YES or NO.",
        [
          ["listen\nsilent", "YES", true],
          ["rat\ncar", "NO"],
          ["Dormitory\ndirty room", "YES"],
        ],
        { python: "a = input()\nb = input()\n\n# Write your solution here\n" },
      ),
      coding(
        "Maximum subarray sum",
        "Read n integers and print the largest sum of a non-empty run of consecutive numbers.\n\nInput: n on the first line, then n integers on the second.\nOutput: one integer.",
        [
          ["9\n-2 1 -3 4 -1 2 1 -5 4", "6", true],
          ["1\n-7", "-7"],
          ["5\n1 2 3 4 5", "15"],
        ],
        { python: "n = int(input())\nnums = list(map(int, input().split()))\n\n# Write your solution here\n" },
      ),
    ],
  },
];
