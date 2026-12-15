import type { CodegenConfig } from '@graphql-codegen/cli';

// One schema file is the source of truth for both packages.
const config: CodegenConfig = {
  overwrite: true,
  schema: 'server/src/schema.graphql',
  ignoreNoDocuments: true,
  generates: {
    'server/src/__generated__/resolvers-types.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        contextType: '../context.js#Context',
        useIndexSignature: true,
        useTypeImports: true,
        defaultScalarType: 'unknown',
        // String unions, so resolvers return plain 'MAIN' / 'COMBAT' without importing enums.
        enumsAsTypes: true,
        // Parents that carry more than the schema exposes.
        mappers: {
          MoneyMaker: '../hub/hub.js#MoneyMakerModel',
          SkillAction: '../hub/hub.js#SkillActionModel',
          BirdhouseTier: '../skills/hunter/index.js#BirdhouseTierModel',
          ConstructionContractTier: '../skills/construction/index.js#ContractTierModel',
          RangedAmmo: '../skills/ranged/index.js#RangedAmmoModel',
          RangedEnchantedBolt: '../skills/ranged/index.js#RangedEnchantedBoltModel',
          PrayerRemainsMethod: '../skills/prayer/index.js#RemainsXpModel',
          FletchingItem: '../skills/fletching/index.js#FletchingItemModel',
          ValeTotem: '../skills/fletching/index.js#ValeTotemModel',
        },
      },
    },
    'client/src/gql/': {
      documents: ['client/src/**/*.{ts,tsx}', '!client/src/gql/**'],
      preset: 'client',
      config: { useTypeImports: true, defaultScalarType: 'unknown', enumsAsTypes: true },
      presetConfig: { fragmentMasking: false },
    },
  },
};

export default config;
