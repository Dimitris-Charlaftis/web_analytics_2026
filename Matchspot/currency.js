export const currencies = {
  USD: { name: 'US dollar', symbol: '$' },
  EUR: { name: 'Euro', symbol: '€' },
  GBP: { name: 'British pound', symbol: '£' },
  CNY: { name: 'Chinese yuan', symbol: '¥' },
};

export function preferenceLabel(option, currency) {
  if (!option.priceLevel) return option.label;
  return currencies[currency].symbol.repeat(option.priceLevel) + ' ' + option.label;
}
