const LANGUAGE_META = {
  javascript: {
    ext: 'js',
    defaultFile: 'index.js',
    template: `// Welcome to CoCoEd — Collaborative Code Editor\n// Press Ctrl+Enter (or click Run) to execute JavaScript live.\n\nfunction greet(name) {\n  return \`Hello, \${name}! Ready to code together?\`;\n}\n\nconst team = ['Developer', 'Reviewer', 'Designer'];\nteam.forEach((member) => console.log(greet(member)));\n`,
  },
  typescript: {
    ext: 'ts',
    defaultFile: 'index.ts',
    template: `// TypeScript workspace\ninterface Collaborator {\n  name: string;\n  role: 'driver' | 'navigator';\n}\n\nfunction introduce(person: Collaborator): string {\n  return \`\${person.name} is joining as \${person.role}\`;\n}\n\nconsole.log(introduce({ name: 'Alex', role: 'driver' }));\n`,
  },
  python: {
    ext: 'py',
    defaultFile: 'main.py',
    template: `# Python workspace\ndef greet(name: str) -> str:\n    return f"Hello, {name}! Welcome to CoCoEd."\n\nif __name__ == "__main__":\n    for role in ["Backend", "Frontend", "ML"]:\n        print(greet(role))\n`,
  },
  html: {
    ext: 'html',
    defaultFile: 'index.html',
    template: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Live Preview</title>\n  <style>\n    body {\n      margin: 0;\n      min-height: 100vh;\n      display: grid;\n      place-items: center;\n      font-family: system-ui, sans-serif;\n      background: linear-gradient(135deg, #0f172a, #1e1b4b);\n      color: #f8fafc;\n    }\n    .card {\n      padding: 2rem 2.5rem;\n      border-radius: 16px;\n      background: rgba(255, 255, 255, 0.08);\n      border: 1px solid rgba(255, 255, 255, 0.16);\n      text-align: center;\n    }\n    button {\n      margin-top: 1rem;\n      padding: 0.65rem 1.25rem;\n      border: none;\n      border-radius: 8px;\n      background: #6366f1;\n      color: white;\n      font-weight: 600;\n      cursor: pointer;\n    }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <h1>Hello from CoCoEd ✨</h1>\n    <p>Edit this HTML/CSS/JS and click Run to preview live.</p>\n    <button onclick="document.getElementById('count').textContent++">\n      Clicks: <span id="count">0</span>\n    </button>\n  </div>\n</body>\n</html>\n`,
  },
  css: {
    ext: 'css',
    defaultFile: 'styles.css',
    template: `/* Shared stylesheet */\n:root {\n  --accent: #6366f1;\n  --bg: #0f172a;\n  --text: #f8fafc;\n}\n\nbody {\n  margin: 0;\n  background: var(--bg);\n  color: var(--text);\n  font-family: system-ui, sans-serif;\n}\n`,
  },
  java: {
    ext: 'java',
    defaultFile: 'Main.java',
    template: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from CoCoEd!");\n    }\n}\n`,
  },
  c_cpp: {
    ext: 'cpp',
    defaultFile: 'main.cpp',
    template: `#include <iostream>\n\nint main() {\n    std::cout << "Hello from CoCoEd!" << std::endl;\n    return 0;\n}\n`,
  },
  csharp: {
    ext: 'cs',
    defaultFile: 'Program.cs',
    template: `using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello from CoCoEd!");\n    }\n}\n`,
  },
  go: {
    ext: 'go',
    defaultFile: 'main.go',
    template: `package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello from CoCoEd!")\n}\n`,
  },
  rust: {
    ext: 'rs',
    defaultFile: 'main.rs',
    template: `fn main() {\n    println!("Hello from CoCoEd!");\n}\n`,
  },
  ruby: {
    ext: 'rb',
    defaultFile: 'main.rb',
    template: `def greet(name)\n  "Hello, #{name}! Welcome to CoCoEd."\nend\n\nputs greet("World")\n`,
  },
  php: {
    ext: 'php',
    defaultFile: 'index.php',
    template: `<?php\n\nfunction greet($name) {\n    return "Hello, {$name}!";\n}\n\necho greet("CoCoEd") . PHP_EOL;\n`,
  },
  swift: {
    ext: 'swift',
    defaultFile: 'main.swift',
    template: `import Foundation\n\nfunc greet(_ name: String) -> String {\n    return "Hello, \\(name)!"\n}\n\nprint(greet("CoCoEd"))\n`,
  },
  kotlin: {
    ext: 'kt',
    defaultFile: 'Main.kt',
    template: `fun main() {\n    println("Hello from CoCoEd!")\n}\n`,
  },
  json: {
    ext: 'json',
    defaultFile: 'data.json',
    template: `{\n  "project": "CoCoEd",\n  "version": "2.0.0",\n  "collaborative": true\n}\n`,
  },
  markdown: {
    ext: 'md',
    defaultFile: 'NOTES.md',
    template: `# Room Notes\n\n- Share ideas and architecture notes here.\n- Use the chat panel for quick discussions.\n`,
  },
  sql: {
    ext: 'sql',
    defaultFile: 'query.sql',
    template: `SELECT id, username, created_at\nFROM users\nORDER BY created_at DESC\nLIMIT 20;\n`,
  },
};

function normalizeLanguage(lang) {
  if (!lang) return 'javascript';
  const key = String(lang).toLowerCase().trim();
  if (key === 'c++' || key === 'cpp' || key === 'c') return 'c_cpp';
  if (key === 'c#' || key === 'cs') return 'csharp';
  if (key === 'js') return 'javascript';
  if (key === 'ts') return 'typescript';
  if (key === 'py') return 'python';
  if (key === 'md') return 'markdown';
  return LANGUAGE_META[key] ? key : 'javascript';
}

function getStarterFile(language = 'javascript', fileId = 'main') {
  const normalized = normalizeLanguage(language);
  const meta = LANGUAGE_META[normalized];
  return {
    fileId,
    name: meta.defaultFile,
    language: normalized,
    content: meta.template,
    updatedAt: new Date(),
  };
}

function inferLanguageFromFilename(filename = '') {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const map = {
    js: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    jsx: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    py: 'python',
    html: 'html',
    htm: 'html',
    css: 'css',
    java: 'java',
    c: 'c_cpp',
    cpp: 'c_cpp',
    cc: 'c_cpp',
    h: 'c_cpp',
    cs: 'csharp',
    go: 'go',
    rs: 'rust',
    rb: 'ruby',
    php: 'php',
    swift: 'swift',
    kt: 'kotlin',
    json: 'json',
    md: 'markdown',
    sql: 'sql',
  };
  return map[ext] || null;
}

module.exports = {
  LANGUAGE_META,
  normalizeLanguage,
  getStarterFile,
  inferLanguageFromFilename,
};
