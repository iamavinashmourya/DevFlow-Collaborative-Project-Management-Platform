import { passwordRules } from './validation.js';

/** Live checklist of password requirements, used as the password field's hint. */
export default function PasswordChecklist({ password }) {
  return (
    <ul className="password-checklist">
      {passwordRules.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.id} className={met ? 'password-checklist__item password-checklist__item--met' : 'password-checklist__item'}>
            <span aria-hidden="true">{met ? '✓' : '○'}</span> {rule.label}
            <span className="ui-visually-hidden">{met ? ' (met)' : ' (not met)'}</span>
          </li>
        );
      })}
    </ul>
  );
}
