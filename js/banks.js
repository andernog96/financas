// Ícone do banco de cada conta: identifica o banco pelo nome da conta e usa o ícone do site
// do próprio banco (favicon). Sem internet ou sem ícone, mostra as iniciais na cor do banco.

const BANKS = [
  [/nu ?bank|\bnu\b|nubank/i, 'Nubank', 'nubank.com.br', '#820ad1', 'Nu'],
  [/ita[uú]/i, 'Itaú', 'itau.com.br', '#ec7000', 'It'],
  [/bradesco/i, 'Bradesco', 'bradesco.com.br', '#cc092f', 'Br'],
  [/santander/i, 'Santander', 'santander.com.br', '#ec0000', 'Sa'],
  [/caixa|\bcef\b/i, 'Caixa', 'caixa.gov.br', '#005ca9', 'Cx'],
  [/banco do brasil|\bbb\b|ourocard/i, 'Banco do Brasil', 'bb.com.br', '#fcfc30', 'BB'],
  [/\binter\b|banco inter/i, 'Inter', 'bancointer.com.br', '#ff7a00', 'In'],
  [/\bc6\b|c6 ?bank/i, 'C6 Bank', 'c6bank.com.br', '#242424', 'C6'],
  [/mercado ?pago/i, 'Mercado Pago', 'mercadopago.com.br', '#00b1ea', 'MP'],
  [/pic ?pay/i, 'PicPay', 'picpay.com', '#11c76f', 'PP'],
  [/sicredi/i, 'Sicredi', 'sicredi.com.br', '#3fa110', 'Si'],
  [/sicoob/i, 'Sicoob', 'sicoob.com.br', '#003641', 'Sc'],
  [/btg/i, 'BTG Pactual', 'btgpactual.com', '#0d2c54', 'BT'],
  [/\bxp\b/i, 'XP', 'xpi.com.br', '#111111', 'XP'],
  [/rico/i, 'Rico', 'rico.com.vc', '#ff5a00', 'Ri'],
  [/neon/i, 'Neon', 'neon.com.br', '#00a5ff', 'Ne'],
  [/\bnext\b/i, 'Next', 'next.me', '#00ff5f', 'Nx'],
  [/pag ?bank|pag ?seguro/i, 'PagBank', 'pagbank.com.br', '#1bb99a', 'PB'],
  [/original/i, 'Original', 'original.com.br', '#00a857', 'Or'],
  [/banrisul/i, 'Banrisul', 'banrisul.com.br', '#0062a8', 'Bs'],
  [/will ?bank/i, 'Will Bank', 'willbank.com.br', '#ffd400', 'Wi'],
  [/porto/i, 'Porto Bank', 'portoseguro.com.br', '#0046c0', 'Po'],
  [/cora/i, 'Cora', 'cora.com.br', '#fe3e6d', 'Co'],
  [/stone/i, 'Stone', 'stone.com.br', '#00a868', 'St'],
  [/safra/i, 'Safra', 'safra.com.br', '#0b2340', 'Sf'],
  [/bmg/i, 'BMG', 'bancobmg.com.br', '#ff6c00', 'BM'],
  [/pan\b|banco pan/i, 'Banco Pan', 'bancopan.com.br', '#0094ff', 'Pa'],
  [/sofisa/i, 'Sofisa', 'sofisadireto.com.br', '#00a19a', 'So'],
  [/ame\b/i, 'Ame', 'amedigital.com', '#ff0f68', 'Am'],
];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function bankOf(acc, items = []) {
  const text = [acc.bank, acc.name].filter(Boolean).join(' ');
  for (const [re, name, domain, color, ini] of BANKS) if (re.test(text)) return { name, domain, color, ini };
  // conexão direta (não Meu Pluggy): usa o ícone do conector informado pela Pluggy
  const item = items.find(i => i.id === acc.itemId);
  if (item && item.connectorImage && !/meu ?pluggy/i.test(item.connectorName || '')) {
    return { name: item.connectorName, image: item.connectorImage, color: item.connectorColor ? `#${item.connectorColor}` : '#5f6368', ini: (item.connectorName || '?').slice(0, 2) };
  }
  const words = String(acc.name || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  return { name: null, color: acc.kind === 'credit' ? '#4a5568' : '#2d6a8f', ini: (words[0]?.[0] || '?') + (words[1]?.[0] || '') };
}

export function bankIcon(acc, items, small = false) {
  if (acc.kind === 'cash') return `<span class="bank ${small ? 'sm' : ''}" style="background:#0aac23" title="Dinheiro">💵</span>`;
  const b = bankOf(acc, items);
  const src = b.image || (b.domain ? `https://www.google.com/s2/favicons?domain=${b.domain}&sz=64` : '');
  const fg = /^#(f|e|d)/i.test(b.color) ? '#222' : '#fff';
  return `<span class="bank ${small ? 'sm' : ''}" style="background:${b.color};color:${fg}" title="${esc(b.name || acc.name)}">${esc(b.ini)}${src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
}

export const BANK_NAMES = BANKS.map(b => b[1]);
