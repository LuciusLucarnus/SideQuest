import type { Strings } from './i18n';
import type { Lang, Quest } from './types';

export function money(amount: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function costRange(quest: Quest, lang: Lang): string {
  const min = money(quest.cost.min, lang);
  const max = money(quest.cost.max, lang);
  return lang === 'de' ? `${min} bis ${max}` : `${min} to ${max}`;
}

export function whoList(quest: Quest, t: Strings): string {
  return quest.who.map((who) => t.options.who[who]).join(' / ');
}
