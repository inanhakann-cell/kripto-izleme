#!/usr/bin/env bash
# Kripto sanal izleme: VPS'te tek komutla kurulum (ubuntu kullanicisiyla, SSH oturumunda calistir).
#   bash <(curl -fsSL https://raw.githubusercontent.com/inanhakann-cell/kripto-izleme/main/kur.sh)
# Tekrar calistirmak guvenli. Gizli degerler yalniz bu ekranda, gorunmeden sorulur; hicbir yere yazdirilmaz.
set -euo pipefail
DAL=claude/magical-gates-g2tgvd
KOD=git@github.com:inanhakann-cell/arac-evrak.git
DURUM=git@github.com:inanhakann-cell/kripto-izleme.git
baslik() { printf '\n==== %s ====\n' "$1"; }

baslik "1/6 Anahtarlar"
mkdir -p ~/.ssh && chmod 700 ~/.ssh
[ -f ~/.ssh/kripto_kod ] || ssh-keygen -q -t ed25519 -N "" -f ~/.ssh/kripto_kod -C kripto-vps-kod
if ! sudo test -f /var/lib/kripto/.ssh/id_ed25519; then
  [ -f ~/.ssh/kripto_durum ] || ssh-keygen -q -t ed25519 -N "" -f ~/.ssh/kripto_durum -C kripto-vps-durum
fi
grep -q '^github.com' ~/.ssh/known_hosts 2>/dev/null || ssh-keyscan -t ed25519 github.com >> ~/.ssh/known_hosts 2>/dev/null
# ssh -T basarida da 1 doner; pipefail yuzunden boru yerine ciktiyi yakala
dene() { local o; o=$(ssh -T -i "$1" -o IdentitiesOnly=yes -o BatchMode=yes git@github.com 2>&1 || true); [[ $o == *"successfully authenticated"* ]] || { echo "($o)"; return 1; }; }
until dene ~/.ssh/kripto_kod; do
  echo
  echo "A) github.com/inanhakann-cell/arac-evrak/settings/keys -> Add deploy key"
  echo "   Title: kripto-vps-kod   |   'Allow write access' ISARETSIZ   |   Key:"
  cat ~/.ssh/kripto_kod.pub
  read -rp "Ekleyince Enter'a bas..." _
done
echo "arac-evrak okuma anahtari: TAMAM"
if [ -f ~/.ssh/kripto_durum ]; then
  until dene ~/.ssh/kripto_durum; do
    echo
    echo "B) github.com/inanhakann-cell/kripto-izleme/settings/keys -> Add deploy key"
    echo "   Title: kripto-vps-durum   |   'Allow write access' ISARETLI   |   Key:"
    cat ~/.ssh/kripto_durum.pub
    read -rp "Ekleyince Enter'a bas..." _
  done
  echo "kripto-izleme yazma anahtari: TAMAM"
fi

baslik "2/6 Kod"
sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git curl >/dev/null
export GIT_SSH_COMMAND="ssh -i $HOME/.ssh/kripto_kod -o IdentitiesOnly=yes"
if [ -d ~/arac-evrak/.git ]; then git -C ~/arac-evrak pull -q; else git clone -q --branch "$DAL" "$KOD" ~/arac-evrak; fi
unset GIT_SSH_COMMAND
git -C ~/arac-evrak log -1 --format='Surum: %h %s'

baslik "3/6 Sunucu kurulumu (birkac dakika)"
sudo bash ~/arac-evrak/borsa-asistan/deploy/kripto/kurulum.sh

baslik "4/6 Durum yedegi"
if [ -f ~/.ssh/kripto_durum ]; then
  sudo install -o kripto -g kripto -m 600 ~/.ssh/kripto_durum /var/lib/kripto/.ssh/id_ed25519 && rm -f ~/.ssh/kripto_durum ~/.ssh/kripto_durum.pub
fi
sudo -u kripto bash -c '
  export HOME=/var/lib/kripto; cd "$HOME"
  grep -q "^github.com" ~/.ssh/known_hosts 2>/dev/null || ssh-keyscan -t ed25519 github.com >> ~/.ssh/known_hosts 2>/dev/null
  [ -d repo/.git ] || git clone -q '"$DURUM"' repo
  git -C repo config user.name kripto-vps && git -C repo config user.email kripto-vps@localhost
  git -C repo pull -q --rebase && git -C repo push -q --dry-run origin HEAD && echo "kripto-izleme yazma: TAMAM"'

baslik "5/6 Telegram"
if sudo grep -Eq '^TELEGRAM_BOT_TOKEN=[0-9]+:[A-Za-z0-9_-]+$' /etc/kripto/ortam && sudo grep -Eq '^TELEGRAM_CHAT_ID=-?[0-9]+$' /etc/kripto/ortam; then
  echo "Zaten dolu, atlandi."
else
  echo "Render -> borsa-asistan-bot -> Environment sayfasindaki degerleri yapistir (ekranda gorunmez)."
  read -rsp "TELEGRAM_BOT_TOKEN: " TOK; echo
  read -rsp "TELEGRAM_CHAT_ID (senin ozel sohbetin): " CID; echo
  # yapistirma kacis karakterlerini (^[[200~ vb.) ve bosluklari temizle
  TOK=$(printf '%s' "$TOK" | sed 's/\x1b\[20[01]~//g' | tr -cd 'A-Za-z0-9:_-')
  CID=$(printf '%s' "$CID" | sed 's/\x1b\[20[01]~//g' | tr -cd '0-9-')
  printf 'TELEGRAM_BOT_TOKEN=%s\nTELEGRAM_CHAT_ID=%s\n' "$TOK" "$CID" | sudo tee /etc/kripto/ortam >/dev/null
  KOD_HTTP=$(curl -s -o /dev/null -w '%{http_code}' --config - <<<"url = \"https://api.telegram.org/bot$TOK/sendMessage\"" \
    --data-urlencode "chat_id=$CID" --data-urlencode "text=🪙 Kripto sunucusu kuruldu, deneme mesaji." || true)
  unset TOK CID
  [ "$KOD_HTTP" = 200 ] && echo "Telegram deneme mesaji gonderildi: TAMAM" || echo "UYARI: Telegram cevabi $KOD_HTTP (token/chat id yanlis olabilir; tekrar calistirmak icin: sudo nano /etc/kripto/ortam)"
fi
sudo systemctl restart kripto-kaydedici

baslik "6/6 Denemeler"
cd /opt/kripto/kod/borsa-asistan
sudo -u kripto /opt/kripto/venv/bin/python scripts/kripto_gunluk.py --karsilastir || echo "UYARI: karsilastirma hata verdi"
sudo -u kripto /opt/kripto/venv/bin/python scripts/kripto_gunluk.py --kuru --durum /tmp/deneme.json 2>&1 | tail -n 25 || echo "UYARI: kuru calisma hata verdi"
sleep 20
systemctl is-active kripto-kaydedici kripto-gunluk.timer kripto-bekci.timer
ls /var/lib/kripto/veri/"$(date -u +%F)"/ 2>/dev/null | head
echo
echo "BITTI. Bu ekranin ekran goruntusunu Claude'a gonder (icinde gizli bilgi yok)."
