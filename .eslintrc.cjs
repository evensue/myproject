module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: [
    'dist',
    '.eslintrc.cjs',
    // Legacy marketing pages unused by the Map Agent entrypoint
    'src/Tab*.jsx',
    'src/Head.jsx',
    'src/Mid.jsx',
    'src/Content.jsx',
    'src/Footer.jsx',
    'src/Conform.jsx',
    'src/Solution.jsx',
    'src/Dots.jsx',
    'src/component/**',
    'ScrollListener.jsx',
    'electron/**',
    'scripts/**',
    'release/**',
  ],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  settings: { react: { version: '18.2' } },
  plugins: ['react-refresh'],
  rules: {
    'react/prop-types': 'off',
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
  },
}
