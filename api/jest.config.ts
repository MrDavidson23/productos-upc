import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

// Path aliases (e.g. the ones added by `nest g library`) live in tsconfig.json,
// so they are read from there instead of being duplicated here.
const { config: tsconfig } = ts.readConfigFile(
  './tsconfig.json',
  ts.sys.readFile,
);
const paths = tsconfig?.compilerOptions?.paths ?? {};

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: {
    ...pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
    // El cliente generado por Prisma (src/generated/prisma) importa entre sí
    // con especificadores ".js" que en realidad son archivos ".ts" (una
    // convención de TypeScript moderno que `tsc` resuelve solo al compilar
    // el proyecto completo). Jest no compila el proyecto, transpila cada
    // archivo por separado, así que no lo resuelve solo: sin este mapeo
    // (que saca el ".js" final de cualquier import relativo y deja que
    // Jest encuentre el ".ts" por su cuenta), ningún test que toque
    // PrismaService falla con "Cannot find module './internal/class.js'".
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    'libs/**/*.(t|j)s',
    'apps/**/*.(t|j)s',
  ],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
};

export default config;
