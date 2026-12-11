import { sentryVitePlugin } from '@sentry/vite-plugin';
import vue from '@vitejs/plugin-vue';
import * as fs from 'fs';
import * as path from 'path';
import { defineConfig, loadEnv, Plugin, UserConfig } from 'vite';
import { version } from './package.json';

// Une variable d'environnement ne compte que si elle contient au moins un
// caractère non blanc. `SENTRY_RELEASE` est alors utilisée, sinon on retombe
// sur la version du paquet.
function resoudreSentryRelease(): string {
  const releaseProcessus = process.env.SENTRY_RELEASE?.trim();
  return releaseProcessus || version;
}

// Les cartes de sources ne doivent jamais être servies publiquement. Quand le
// plugin Sentry est actif, il les supprime lui-même après téléversement ; ce
// plugin assure le même résultat dans tous les autres cas (réglages de
// téléversement absents, environnement hors production).
function supprimerCartesSources(): Plugin {
  const supprimer = (dossier: string): void => {
    if (!fs.existsSync(dossier)) {
      return;
    }
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.resolve(dossier, entree.name);
      if (entree.isDirectory()) {
        supprimer(chemin);
      } else if (entree.name.endsWith('.map')) {
        fs.rmSync(chemin);
      }
    }
  };
  return {
    name: 'supprimer-cartes-sources',
    apply: 'build',
    closeBundle() {
      supprimer(path.resolve(__dirname, 'dist'));
    },
  };
}

export function creerViteConfig(mode: string): UserConfig {
  // `loadEnv` combine les fichiers `.env.*` puis les variables déjà présentes
  // dans le processus : ces dernières écrasent les mêmes clés lues dans les
  // fichiers. Le résultat est donc identique que `VITE_ENV` provienne d'un
  // fichier ou de l'environnement du processus.
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const environnementProduction = env.VITE_ENV === 'production';
  const sentryRelease = resoudreSentryRelease();

  return {
    build: {
      // `hidden` : les cartes sont générées pour Sentry mais aucune adresse de
      // correspondance (`sourceMappingURL`) n'est écrite dans les fichiers
      // publiés. Les fichiers `.map` sont supprimés de `dist` après le build.
      sourcemap: 'hidden',
    },
    plugins: [
      vue(),
      ...(environnementProduction
        ? [
            sentryVitePlugin({
              authToken: process.env.SENTRY_AUTH_TOKEN,
              org: process.env.SENTRY_ORG || 'betagouv',
              project: process.env.SENTRY_PROJECT || 'front-dev',
              url: process.env.SENTRY_URL || 'https://sentry.incubateur.net/',
              release: {
                name: sentryRelease,
              },
              sourcemaps: {
                filesToDeleteAfterUpload: ['dist/**/*.map'],
              },
            }),
          ]
        : []),
      supprimerCartesSources(),
    ],
    server: {
      host: '0.0.0.0',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(version),
      __SENTRY_RELEASE__: JSON.stringify(sentryRelease),
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => creerViteConfig(mode));
