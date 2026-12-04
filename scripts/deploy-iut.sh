#!/usr/bin/env bash
set -euo pipefail

readonly expected_branch="projet"
readonly iut_login="${IUT_LOGIN:-garnierm}"
readonly transit_host="iut2-dg-transit.u-ga.fr"
readonly remote_path="public_html/r5real05"

repository_root="$(git rev-parse --show-toplevel)"
current_branch="$(git -C "$repository_root" branch --show-current)"

if [[ "$current_branch" != "$expected_branch" ]]; then
  printf 'Déploiement annulé : branche actuelle « %s », branche attendue « %s ».\n' \
    "$current_branch" "$expected_branch" >&2
  exit 1
fi

if [[ -n "$(git -C "$repository_root" status --porcelain)" ]]; then
  printf 'Déploiement annulé : enregistre ou mets de côté tes modifications avant de déployer.\n' >&2
  exit 1
fi

if [[ ! "$iut_login" =~ ^[a-zA-Z0-9._-]+$ ]]; then
  printf 'Login IUT invalide : seuls les caractères alphanumériques, ., _ et - sont acceptés.\n' >&2
  exit 1
fi

if ! command -v rsync >/dev/null 2>&1 || ! command -v ssh >/dev/null 2>&1; then
  printf 'Le déploiement nécessite rsync et ssh sur cette machine.\n' >&2
  exit 1
fi

cd "$repository_root"
npm run build -- --configuration production --base-href "/~${iut_login}/r5real05/"

ssh "${iut_login}@${transit_host}" "mkdir -p '${remote_path}'"
rsync -avz dist/garnierm-ToH2026/browser/ \
  "${iut_login}@${transit_host}:${remote_path}/"

printf '\nLes fichiers ont été copiés. Dans la session SSH qui va s’ouvrir, exécute :\n'
printf '  setup-public-html\n'
printf 'Puis saisis « exit » pour terminer le déploiement.\n\n'
ssh -t "${iut_login}@${transit_host}" \
  "cd '${remote_path}' && exec bash -l"

printf '\nDéploiement terminé : http://iut2-dg-www-etu.u-ga.fr/~%s/r5real05/\n' "$iut_login"
