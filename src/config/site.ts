/** 公開網址與版本登記檔；版本登記同右鋭特攻，發布到 gh-pages 分支同特戰英灝 */
export const GAME_URL = 'https://janezding-droid.github.io/YoreyChase/';
/** 目前建置的發布編號（YYMMDD-HHMM，UTC+8）；開發環境為空字串 */
export const BUILD: string = typeof __BUILD__ === 'string' ? __BUILD__ : '';
