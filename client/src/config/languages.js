export const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', ext: 'js', badge: 'JS', color: '#f7df1e', runnable: 'js' },
  { id: 'typescript', label: 'TypeScript', ext: 'ts', badge: 'TS', color: '#3178c6', runnable: false },
  { id: 'python', label: 'Python', ext: 'py', badge: 'PY', color: '#3776ab', runnable: false },
  { id: 'html', label: 'HTML', ext: 'html', badge: 'HTML', color: '#e34f26', runnable: 'html' },
  { id: 'css', label: 'CSS', ext: 'css', badge: 'CSS', color: '#264de4', runnable: 'html' },
  { id: 'java', label: 'Java', ext: 'java', badge: 'JAVA', color: '#ea2d2e', runnable: false },
  { id: 'c_cpp', label: 'C / C++', ext: 'cpp', badge: 'C++', color: '#00599c', runnable: false },
  { id: 'csharp', label: 'C#', ext: 'cs', badge: 'C#', color: '#68217a', runnable: false },
  { id: 'go', label: 'Go', ext: 'go', badge: 'GO', color: '#00add8', runnable: false },
  { id: 'rust', label: 'Rust', ext: 'rs', badge: 'RS', color: '#dea584', runnable: false },
  { id: 'ruby', label: 'Ruby', ext: 'rb', badge: 'RB', color: '#cc342d', runnable: false },
  { id: 'php', label: 'PHP', ext: 'php', badge: 'PHP', color: '#777bb4', runnable: false },
  { id: 'swift', label: 'Swift', ext: 'swift', badge: 'SW', color: '#f05138', runnable: false },
  { id: 'kotlin', label: 'Kotlin', ext: 'kt', badge: 'KT', color: '#7f52ff', runnable: false },
  { id: 'json', label: 'JSON', ext: 'json', badge: '{}', color: '#10b981', runnable: false },
  { id: 'markdown', label: 'Markdown', ext: 'md', badge: 'MD', color: '#94a3b8', runnable: false },
  { id: 'sql', label: 'SQL', ext: 'sql', badge: 'SQL', color: '#f59e0b', runnable: false },
];

export const LANGUAGE_MAP = Object.fromEntries(LANGUAGES.map((l) => [l.id, l]));

export function getLanguageInfo(langId) {
  return LANGUAGE_MAP[langId] || LANGUAGE_MAP.javascript;
}

export function inferLanguageFromName(filename = '') {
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

export const EDITOR_THEMES = [
  { id: 'one_dark', label: 'One Dark' },
  { id: 'tomorrow_night', label: 'Tomorrow Night' },
  { id: 'dracula', label: 'Dracula' },
  { id: 'monokai', label: 'Monokai' },
  { id: 'github_dark', label: 'GitHub Dark' },
  { id: 'github', label: 'GitHub Light' },
  { id: 'chrome', label: 'Chrome Light' },
];
