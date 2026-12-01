module.exports = {
  bumpFiles: [
    {
      filename: 'package.json',
      type: 'json',
    },
    {
      filename: 'packages/core/package.json',
      type: 'json',
    },
    {
      filename: 'packages/node/package.json',
      type: 'json',
    },
    {
      filename: 'packages/ai/package.json',
      type: 'json',
    },
    {
      filename: 'packages/samples/package.json',
      type: 'json',
    },
    {
      filename: 'packages/cli/package.json',
      type: 'json',
    },
    {
      filename: 'packages/playground/package.json',
      type: 'json',
    },
    {
      filename: 'packages/playground/web/package.json',
      type: 'json',
    },
    {
      filename: 'packages/create-yamlresume/package.json',
      type: 'json',
    },
    {
      filename: 'packages/json2yamlresume/package.json',
      type: 'json',
    },
    {
      filename: 'packages/rendercv2yamlresume/package.json',
      type: 'json',
    },
    {
      filename: 'packages/testing/package.json',
      type: 'json',
    },
    {
      filename: 'packages/core/src/schema/schema.json',
      type: 'json'
    },
    {
      filename: 'packages/core/src/schema/resume.ts',
      updater: 'scripts/updater-resume.cjs',
    },
  ],
};
