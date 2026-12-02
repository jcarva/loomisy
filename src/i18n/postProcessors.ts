import type { PostProcessorModule } from 'i18next';

/**
 * R-ST-6: line names are lower-case so they read well inside a sentence. When a template starts with
 * `{line}`, the first letter of the formatted message is upper-cased. This runs on the whole
 * sentence, after interpolation; no code joins fragments (R-PR-4).
 */
export const capitaliseLineStart: PostProcessorModule = {
  type: 'postProcessor',
  name: 'capitaliseLineStart',
  process(value, key, options, translator) {
    const resolved = translator.resolve(key, options) as { res?: unknown } | undefined;
    const template = resolved?.res;
    if (typeof template !== 'string' || !template.startsWith('{line}')) return value;
    const [first, ...rest] = [...value];
    if (first === undefined) return value;
    return first.toLocaleUpperCase('en') + rest.join('');
  },
};
