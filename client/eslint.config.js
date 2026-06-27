// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', '.angular/**', 'coverage/**'],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Shared attribute directives use the app's `ft` prefix by convention
      // (ftTip, ftClickable); `app` is also accepted.
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: ['app', 'ft'], style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      // Pre-existing debt in this previously-unlinted codebase — surfaced as
      // warnings (tracked, fix-forward) so the lint script reflects real
      // correctness errors. See the audit report for the cleanup plan.
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-empty': 'warn',
      '@angular-eslint/no-empty-lifecycle-method': 'warn',
      '@angular-eslint/prefer-inject': 'warn',
    },
  },
  {
    files: ['**/*.html'],
    extends: [
      ...angular.configs.templateRecommended,
      ...angular.configs.templateAccessibility,
    ],
    rules: {
      // Idiomatic `x != null` nullish checks are allowed.
      '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }],
      // Accessibility debt across ~60 components — needs a dedicated a11y pass
      // (keyboard handlers, label/control wiring). Tracked as warnings.
      '@angular-eslint/template/click-events-have-key-events': 'warn',
      '@angular-eslint/template/interactive-supports-focus': 'warn',
      '@angular-eslint/template/label-has-associated-control': 'warn',
      '@angular-eslint/template/no-autofocus': 'warn',
    },
  },
);
