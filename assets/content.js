window.CTF_CONTENT = {
  "title": "BMW MiniTrooper CTF",
  "subtitle": "Source Lockdown",
  "sections": [
    {
      "key": "welcome",
      "title": "Welcome",
      "paragraphs": [
        "Never played a CTF (\"Capture The Flag\") before? No problem. A CTF is a security treasure hunt: each question asks you to find one small piece of information, called the flag. You type it in and you get points."
      ]
    },
    {
      "key": "the-story",
      "title": "The story",
      "paragraphs": [
        "A company runs an AI tutoring website called \"Beyond AI\", and its code lives in the repository wiz-demo/tko-code-challenge-frontend. The security platform Wiz has found two problems: the website uses a library with a very dangerous vulnerability, and someone left cloud keys (passwords for the cloud) inside the code. You are the security team, so look around and collect the clues.",
        "You will search in two places. The first is the Instruqt lab \"Wiz | Magic Labs (AI on AWS)\", with its code editor (IDE), the files in it and the automatic fix that Wiz proposed as Pull Request #42. These questions are marked [LAB]. The second is the Wiz portal at https://app.wiz.io, and those questions are marked [WIZ]."
      ]
    },
    {
      "key": "rules",
      "title": "Rules and scoring",
      "paragraphs": [
        "There are 16 flags worth 3000 points in total: six easy ones worth 100 points each, six medium ones worth 200 and four medium-hard ones worth 300. There is no time limit, so take your time, and you can move freely between the questions and solve them in any order.",
        "Answers are not case-sensitive, and you only type the value that is asked for. You can type the answer or copy-paste it. The grey shape in the answer box shows what the answer looks like: every _ stands for one letter or digit. Type the whole answer, including symbols like - . @ and spaces.",
        "Every question starts at its full value and loses value as you go. Each hint you open costs 15% of the question's value, and the second hint only unlocks after the first one. Each wrong answer costs 25%, and the third wrong answer locks the question at 0 points. When you solve a question you get the value that is left. A question never goes below 0, so you can never lose points from other questions. A hint is cheaper than a wrong guess, so if you are stuck, open a hint instead of guessing.",
        "You may use the Claude Code terminal and ask it to explain words you don't know, but it can't see the lab or Wiz for you. In the Wiz portal you only look around: please don't change anything."
      ]
    },
    {
      "key": "tips-for-first-timers",
      "title": "Tips for first-timers",
      "paragraphs": [
        "Read the whole question carefully before you start looking. Hover your mouse over things that are underlined or marked in red, because security tools love to show details in pop-ups. Wiz also has a search box, and searching for a name or an ID you found in the lab is a great way to jump into the portal."
      ]
    },
    {
      "key": "getting-around-wiz",
      "title": "Getting around Wiz",
      "paragraphs": [
        "The menu on the left is your map, and the page you will use the most is Issues, the list of security problems Wiz found. It has a search box at the top where you can type a CVE ID, a resource name or a keyword. Clicking an issue opens a big detail panel on the right, and most answers are further down in that panel, so scroll. Inside an issue there are tabs such as Overview, Investigation and Code to Cloud, so if you can't find something, try another tab. Some [WIZ] questions tell you where to start looking; the last step is always yours."
      ]
    },
    {
      "key": "mini-glossary",
      "title": "Mini glossary",
      "paragraphs": [
        "A CVE is a public ID for one specific security bug, for example CVE-2025-12345. CVSS is a score from 0.0 to 10.0 that says how dangerous a bug is, and anything from 9.0 up is Critical. RCE means Remote Code Execution: an attacker can run their own commands on your server over the internet, which is about as bad as it gets. A package, or dependency, is a ready-made library that a project uses, and JavaScript projects list them in a file called package.json. A secret is a password, key or token, and secrets should never be written in the code. A container is an app packed together with everything it needs to run, Kubernetes is a system that runs many containers, and EKS is Amazon's version of Kubernetes."
      ]
    }
  ],
  "tiers": [
    {
      "key": "easy",
      "label": "Easy",
      "points": 100,
      "note": ""
    },
    {
      "key": "medium",
      "label": "Medium",
      "points": 200,
      "note": ""
    },
    {
      "key": "hard",
      "label": "Medium-hard",
      "points": 300,
      "note": "These four questions all use the same Wiz issue as M3 and M6, so you are already in the right place."
    }
  ],
  "questions": [
    {
      "id": "E1",
      "tier": "easy",
      "points": 100,
      "title": "What's in a name?",
      "where": "LAB",
      "body": [
        "Famous vulnerabilities often get catchy nicknames, like \"Heartbleed\". Wiz has marked one of the files in the lab with a red \"Vulnerability\" label, so find out what Wiz says about it."
      ],
      "question": "What is the nickname of this vulnerability?",
      "pattern": "___________",
      "free": false
    },
    {
      "id": "E2",
      "tier": "easy",
      "points": 100,
      "title": "The guilty package",
      "where": "LAB",
      "body": [
        "The vulnerability is inside one of the packages this project uses. To fix it, you need to know which package it is and which version is installed right now."
      ],
      "question": "Which package, at which version, is vulnerable?",
      "pattern": "____@__._._",
      "free": false
    },
    {
      "id": "E3",
      "tier": "easy",
      "points": 100,
      "title": "How dangerous is it?",
      "where": "LAB or WIZ",
      "body": [
        "Have a look at what the glossary says about CVSS. Wiz shows the CVSS score of this vulnerability."
      ],
      "question": "What is the CVSS score?",
      "pattern": "__._",
      "free": false
    },
    {
      "id": "E4",
      "tier": "easy",
      "points": 100,
      "title": "The government list",
      "where": "LAB or WIZ",
      "body": [
        "A US government agency called CISA keeps a special catalog of vulnerabilities, and when a vulnerability lands on it, the message is \"fix this first!\". Wiz mentions the catalog by its short name, KEV."
      ],
      "question": "What does KEV stand for?",
      "pattern": "_____ _________ _______________",
      "free": false
    },
    {
      "id": "E5",
      "tier": "easy",
      "points": 100,
      "title": "Keys left in the code",
      "where": "LAB",
      "body": [
        "A second file in the lab has a red \"Secret\" label, because someone hid an Amazon Web Services (AWS) key inside the website code. An AWS key has two parts: the Access Key ID, which works like a username, and the Secret Access Key, which works like a password."
      ],
      "question": "What is the AWS Access Key ID written in the code?",
      "pattern": "____________________",
      "free": false
    },
    {
      "id": "E6",
      "tier": "easy",
      "points": 100,
      "title": "What kind of bug is it?",
      "where": "WIZ",
      "body": [
        "Time to open the Wiz portal. Wiz groups what it finds into Issues, and the Critical issue about the CVE you found in the lab has a title that tells you which type of bug this is. Start on the Issues page from the left menu, search for that CVE ID and read the title of the issue marked Critical."
      ],
      "question": "What type of vulnerability is it, according to Wiz?",
      "pattern": "________ _______________",
      "free": false
    },
    {
      "id": "M1",
      "tier": "medium",
      "points": 200,
      "title": "The robot that fixes things",
      "where": "LAB",
      "body": [
        "Wiz doesn't just find problems: it also proposed a fix automatically, as Pull Request (PR) #42. A PR is a suggested code change that a person reviews before accepting it. A PR moves changes from one branch, which is a separate copy of the code, into another one. Here the target branch is \"main\"."
      ],
      "question": "What is the name of the branch the fix comes FROM?",
      "pattern": "___-___________-____-__-__-",
      "free": true
    },
    {
      "id": "M2",
      "tier": "medium",
      "points": 200,
      "title": "Don't forget the lockfile",
      "where": "LAB",
      "body": [
        "package.json says which packages a project needs. A second file, the lockfile, remembers the exact version of every package that gets installed. A good fix updates both files, otherwise the old version could sneak back in."
      ],
      "question": "Besides package.json, which file does PR #42 change?",
      "pattern": "_______-____.____",
      "free": false
    },
    {
      "id": "M3",
      "tier": "medium",
      "points": 200,
      "title": "Two fixes, both correct?",
      "where": "WIZ",
      "body": [
        "Wiz also shows which version of the package fixes the problem. It isn't the same version the PR upgrades to, but both work, and the organizers will explain why at the end. Search Issues for the same CVE as in E6, but this time open the issue whose resource is \"neuralnetworks-frontend\" (it isn't the Critical one). Then scroll down the panel to the part about vulnerabilities, where Wiz lists the package and its current version."
      ],
      "question": "Which fixed version does Wiz show?",
      "pattern": "__._._",
      "free": false
    },
    {
      "id": "M4",
      "tier": "medium",
      "points": 200,
      "title": "The gatekeeper",
      "where": "LAB",
      "body": [
        "Companies use policies, which are rules that automatically check code before it goes live. If the code breaks a rule, the policy can block it. Wiz says which policy the vulnerable package breaks."
      ],
      "question": "What is the name of that policy?",
      "pattern": "_______ _______________ ______",
      "free": false
    },
    {
      "id": "M5",
      "tier": "medium",
      "points": 200,
      "title": "Reading AWS keys like a pro",
      "where": "-",
      "body": [
        "The first four letters of an AWS Access Key ID tell you what kind of key it is. The key you found in E5 is a long-term key: it keeps working until someone deletes it, which makes it dangerous if it leaks. AWS also has temporary keys, which expire on their own and are much safer."
      ],
      "question": "What 4-letter prefix does a TEMPORARY AWS access key ID start with?",
      "pattern": "____",
      "free": false
    },
    {
      "id": "M6",
      "tier": "medium",
      "points": 200,
      "title": "Who can reach it?",
      "where": "WIZ",
      "body": [
        "A vulnerable app that anyone on the internet can reach is the worst case. Wiz tests this from the outside, the way an attacker would, and lists the public web addresses where it reached the app. Open the same neuralnetworks-frontend issue as in M3 and keep scrolling until you find the section about external exposure, with web addresses and ports."
      ],
      "question": "What is the public hostname of neuralnetworks-frontend, without http(s)://, port or path?",
      "pattern": "____.____-___.___________.__",
      "free": false
    },
    {
      "id": "H1",
      "tier": "hard",
      "points": 300,
      "title": "From code to cloud",
      "where": "WIZ",
      "body": [
        "Wiz connects the dots between the code repository, the container image built from it and the app running in the cloud, so the security team knows exactly which code to fix. Wiz calls this \"Code to Cloud\". In the M3 issue, look at the attack path picture near the top of the Overview, or try the tab whose name matches this question's title, and follow the chain from the code repository onwards."
      ],
      "question": "What is the name of the container image repository? Give only the last part of the path.",
      "pattern": "___-____-_________-________-______",
      "free": false
    },
    {
      "id": "H2",
      "tier": "hard",
      "points": 300,
      "title": "Which cluster?",
      "where": "WIZ",
      "body": [
        "neuralnetworks-frontend runs inside a Kubernetes cluster on Amazon (EKS). If an attacker breaks in, that cluster is what they explore next, so the security team needs its name. In the M3 issue, find the \"Primary Resource\" section about the neuralnetworks-frontend Deployment and look through its properties."
      ],
      "question": "What is the name of the EKS cluster?",
      "pattern": "_____-___-____-______",
      "free": false
    },
    {
      "id": "H3",
      "tier": "hard",
      "points": 300,
      "title": "One bug, two IDs",
      "where": "WIZ",
      "body": [
        "This bug was first given two CVE IDs: one for the core library and one for the web framework that is built on top of it, and Wiz still checks for both. Go back to the Issues search results for the CVE from E6 and compare the titles of the Critical and the High issues."
      ],
      "question": "Which other CVE ID does Wiz mention for this bug?",
      "pattern": "___-____-_____",
      "free": false
    },
    {
      "id": "H4",
      "tier": "hard",
      "points": 300,
      "title": "How was it installed?",
      "where": "WIZ",
      "body": [
        "Apps on Kubernetes are often installed with Helm, which works like an app store for Kubernetes. Every install uses a template called a chart, Kubernetes remembers which chart was used as a label, and Wiz shows those labels as \"Tags\" on the resource. Go back to the \"Primary Resource\" section from H2 and find the tags. You'll see a few of them, so think about where the rest could be hiding."
      ],
      "question": "What is the value of the helm.sh/chart tag?",
      "pattern": "___-________-_._._",
      "free": false
    }
  ]
};
