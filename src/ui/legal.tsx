import { Lang, t } from './i18n';

const OWNER = 'Waqar Ali', APP = 'E-Chakki Khata', PHONE = '03186965159', DATE = '29 December 2026';
type Doc = [string, string][];

const privacy: Doc = [
  ['Who we are', `${APP} is built by ${OWNER}. Contact: WhatsApp ${PHONE}.`],
  ['What the app stores', 'The mill’s details and rates, customer names, phone numbers, addresses and tokens, wheat and flour records, payments, expenses and daily closings.'],
  ['Where it is stored', 'On the phone or computer you use. The app does not upload your records to any server. Backup files you download are kept wherever you save them.'],
  ['Who can see it', 'Anyone who can unlock this phone and the app. The app’s maker cannot see your records unless you send them.'],
  ['Sharing', 'The app has no advertising and no usage tracking, and does not sell data. A receipt goes to WhatsApp only when you choose to send it.'],
  ['Security', 'The PIN locks the screen but does not encrypt data on the device. Use your phone lock too. Backup files are password-encrypted. No system is completely secure.'],
  ['Keeping and deleting', 'Records stay until you remove the app’s data . Corrections keep the earlier entry as history. Clearing browser data erases records on that device.'],
  ['Your responsibility', 'The mill owner decides what customer information to record, and should tell customers and have their permission.'],
  ['Changes', 'We will update this page and its date when this policy changes.'],
];
const terms: Doc = [
  ['Using the app', `By using ${APP} you agree to these terms. It helps a flour mill keep records. It does not replace your own checking.`],
  ['Your duties', 'Keep your password, PIN and recovery code private. Check weights, rates and amounts before saving. Keep regular backups and verify important figures. Use the app lawfully.'],
  ['Availability', 'The app works offline on your device. Uninterrupted service is not promised.'],
  ['No warranty', `The app is provided as it is. To the extent the law allows, ${OWNER} is not liable for lost data, lost profit or losses from wrong entries or service interruption.`],
  ['Ending use', 'You may stop using the app at any time. Download your reports and a backup first. Access may be suspended for misuse or non-payment of an agreed fee, after notice.'],
  ['Law', 'These terms are governed by the laws of Pakistan.'],
  ['Changes', 'Updated terms appear here with a new date. Continuing to use the app means you accept them.'],
];
const license: Doc = [
  ['Ownership', `Copyright © 2026 ${OWNER}. All rights reserved. The ${APP} name, logo, design and code belong to ${OWNER}, except third-party parts listed below.`],
  ['Your licence', 'A mill that has been given access may use the app for its own business. This licence is not exclusive and cannot be transferred.'],
  ['Not allowed', 'Without written permission you may not copy, resell, rent, publish or modify the app, or remove its name or credit.'],
  ['Your data', 'The records you enter belong to your mill.'],
  ['Third-party software', 'React and React DOM (MIT), Dexie (Apache 2.0), Workbox (MIT), Inter, Poppins and Noto Nastaliq Urdu fonts (SIL Open Font License). Each remains under its own licence.'],
];
const docs = { privacy, terms, license };
export type DocName = keyof typeof docs;

export function Legal({ lang, name }: { lang: Lang; name: DocName }) {
  return <article className="card legal" dir="ltr" lang="en">
    <p><small>Last updated: {DATE}</small></p>
    {docs[name].map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}
    <p><a href="#about">{t(lang, 'about')}</a></p>
  </article>;
}
export const LegalLinks = ({ lang, onClick }: { lang: Lang; onClick?: (n: DocName) => void }) =>
  <p className="legal-links">{(['privacy', 'terms', 'license'] as const).map(n => onClick
    ? <button type="button" key={n} onClick={() => onClick(n)}>{t(lang, n)}</button> : <a key={n} href={'#' + n}>{t(lang, n)}</a>)}</p>;
