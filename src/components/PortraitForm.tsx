import type { CardDefaults, Disclosure, InterpretationRule, Role, Visibility } from "@/lib/brain-client";
import { CARD_TYPES, simpleRule, SOURCE_TYPES, type Slot } from "@/lib/portrait";

export function SpecSheet({ slots }: { slots: Slot[] }) {
  return (
    <dl className="spec">
      {slots.map((slot) => (
        <div key={slot.key}>
          <dt>{slot.label}</dt>
          <dd className={slot.value ? undefined : "miss"}>{slot.value || "нет"}</dd>
        </div>
      ))}
    </dl>
  );
}

function fid(formId: string, name: string): string {
  return `${formId}-${name}`;
}

export function PropertyFields({
  formId,
  defaults,
  groups,
  knownGroups,
  roles,
  principals,
  showGroups,
  preserve,
}: {
  formId: string;
  defaults?: CardDefaults;
  groups?: string[];
  knownGroups: string[];
  roles: Role[];
  principals: string[];
  showGroups?: boolean;
  preserve?: { interpretation?: InterpretationRule[]; disclosure?: Disclosure };
}) {
  const rule = simpleRule(defaults?.interpretation ?? preserve?.interpretation);
  const complexInterp = Boolean((preserve?.interpretation?.length ?? 0) > 0 && !rule);
  const disc = defaults?.disclosure ?? preserve?.disclosure;
  return (
    <>
      <VisibilityFields formId={formId} current={defaults?.visibility} principals={principals} />
      {showGroups ? (
        <>
          <label htmlFor={fid(formId, "groups")}>Группы</label>
          <input
            id={fid(formId, "groups")}
            name="groups"
            defaultValue={(groups ?? []).join(", ")}
            placeholder="health, gifts"
          />
          {knownGroups.length ? <p className="muted">Уже есть: {knownGroups.join(", ")}</p> : null}
        </>
      ) : null}
      <label htmlFor={fid(formId, "keys")}>Ключи</label>
      <input
        id={fid(formId, "keys")}
        name="keys"
        defaultValue={(defaults?.keys ?? []).join(", ")}
        placeholder="точные слова через запятую"
      />
      <div className="pair">
        <div>
          <label htmlFor={fid(formId, "timeFrom")}>Время, с</label>
          <input id={fid(formId, "timeFrom")} name="timeFrom" type="date" defaultValue={defaults?.time?.from ?? ""} />
        </div>
        <div>
          <label htmlFor={fid(formId, "timeTo")}>Время, по</label>
          <input id={fid(formId, "timeTo")} name="timeTo" type="date" defaultValue={defaults?.time?.to ?? ""} />
        </div>
      </div>
      <label htmlFor={fid(formId, "revalidate")}>Перепроверка</label>
      <input
        id={fid(formId, "revalidate")}
        name="revalidate"
        defaultValue={defaults?.revalidate ?? ""}
        placeholder="P1M, P1Y или never"
      />
      <label htmlFor={fid(formId, "core")}>Ядро для групп</label>
      <input id={fid(formId, "core")} name="core" defaultValue={(defaults?.core ?? []).join(", ")} placeholder="health" />
      <fieldset>
        <legend>Интерпретация</legend>
        {complexInterp ? (
          <p className="muted">Сейчас правило сложнее этой формы. Пустые поля оставят его как есть.</p>
        ) : null}
        <label htmlFor={fid(formId, "interpRole")}>Когда роль</label>
        <input
          id={fid(formId, "interpRole")}
          name="interpRole"
          defaultValue={rule?.role ?? ""}
          list={fid(formId, "roles")}
        />
        <label htmlFor={fid(formId, "interpKind")}>Вид</label>
        <select id={fid(formId, "interpKind")} name="interpKind" defaultValue={rule?.kind ?? "text"}>
          <option value="text">готовый текст</option>
          <option value="directive">указание</option>
        </select>
        <label htmlFor={fid(formId, "interpValue")}>Текст или указание</label>
        <textarea id={fid(formId, "interpValue")} name="interpValue" rows={2} defaultValue={rule?.value ?? ""} />
        {preserve ? (
          <>
            <input type="hidden" name="interpJson" defaultValue={JSON.stringify(preserve.interpretation ?? [])} />
            <label className="check">
              <input type="checkbox" name="clearInterp" />
              Убрать интерпретацию
            </label>
          </>
        ) : null}
      </fieldset>
      <fieldset>
        <legend>Раскрытие</legend>
        <label htmlFor={fid(formId, "discUntil")}>До даты или условия</label>
        <input id={fid(formId, "discUntil")} name="discUntil" defaultValue={disc?.until ?? ""} placeholder="2030-01-01" />
        <VisibilityFields
          formId={formId}
          idPrefix="discThen"
          modeName="discThen"
          roleName="discThenRole"
          peopleName="discThenPeople"
          label="Потом кому"
          current={disc?.then}
          principals={principals}
        />
        <label htmlFor={fid(formId, "discMeanwhile")}>Пока скрыто, отвечать</label>
        <input id={fid(formId, "discMeanwhile")} name="discMeanwhile" defaultValue={disc?.meanwhile ?? ""} />
        <label htmlFor={fid(formId, "discReview")}>Пересмотр</label>
        <input id={fid(formId, "discReview")} name="discReview" defaultValue={disc?.review ?? ""} placeholder="P1Y или never" />
        {preserve ? (
          <>
            <input type="hidden" name="discJson" defaultValue={JSON.stringify(preserve.disclosure ?? null)} />
            <label className="check">
              <input type="checkbox" name="clearDisc" />
              Убрать раскрытие
            </label>
          </>
        ) : null}
      </fieldset>
      <datalist id={fid(formId, "roles")}>
        {roles.map((role) => (
          <option key={role.name} value={role.name} />
        ))}
      </datalist>
    </>
  );
}

export function VisibilityFields({
  formId,
  current,
  principals,
  idPrefix = "vis",
  modeName = "visMode",
  roleName = "visRole",
  peopleName = "visPeople",
  label = "Видимость",
}: {
  formId: string;
  current?: Visibility;
  principals: string[];
  idPrefix?: string;
  modeName?: string;
  roleName?: string;
  peopleName?: string;
  label?: string;
}) {
  return (
    <>
      <label htmlFor={fid(formId, `${idPrefix}-mode`)}>{label}</label>
      <select id={fid(formId, `${idPrefix}-mode`)} name={modeName} defaultValue={current?.mode ?? ""}>
        <option value="">не задана — только владелец</option>
        <option value="everyone">все</option>
        <option value="owner">только владелец</option>
        <option value="role">роль</option>
        <option value="list">список людей</option>
      </select>
      <label htmlFor={fid(formId, `${idPrefix}-role`)}>Роль</label>
      <input
        id={fid(formId, `${idPrefix}-role`)}
        name={roleName}
        defaultValue={current?.role ?? ""}
        list={fid(formId, "roles")}
      />
      <label htmlFor={fid(formId, `${idPrefix}-people`)}>Люди списка</label>
      <input
        id={fid(formId, `${idPrefix}-people`)}
        name={peopleName}
        defaultValue={(current?.principals ?? []).join(", ")}
        placeholder={principals.join(", ") || "slug через запятую"}
      />
    </>
  );
}

export function CardFields({
  formId,
  name,
  type,
  aliases,
  defaults,
  knownGroups,
  roles,
  principals,
}: {
  formId: string;
  name: string;
  type: string;
  aliases: string[];
  defaults?: CardDefaults;
  knownGroups: string[];
  roles: Role[];
  principals: string[];
}) {
  const types: string[] = CARD_TYPES.includes(type as (typeof CARD_TYPES)[number]) ? [...CARD_TYPES] : [type, ...CARD_TYPES];
  return (
    <>
      <label htmlFor={fid(formId, "name")}>Имя</label>
      <input id={fid(formId, "name")} name="name" required defaultValue={name} />
      <label htmlFor={fid(formId, "type")}>Тип</label>
      <input id={fid(formId, "type")} name="type" required defaultValue={type} list={fid(formId, "types")} />
      <datalist id={fid(formId, "types")}>
        {types.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <label htmlFor={fid(formId, "aliases")}>Псевдонимы</label>
      <input
        id={fid(formId, "aliases")}
        name="aliases"
        defaultValue={aliases.join(", ")}
        placeholder="как ещё называют"
      />
      <PropertyFields
        formId={formId}
        defaults={defaults}
        knownGroups={knownGroups}
        roles={roles}
        principals={principals}
        preserve={{ interpretation: defaults?.interpretation, disclosure: defaults?.disclosure }}
      />
    </>
  );
}

export function FactFields({
  formId,
  text,
  source,
  groups,
  defaults,
  knownGroups,
  roles,
  principals,
  preserve,
}: {
  formId: string;
  text?: string;
  source?: { type?: string; ref?: string; date?: string; note?: string };
  groups?: string[];
  defaults?: CardDefaults;
  knownGroups: string[];
  roles: Role[];
  principals: string[];
  preserve?: { interpretation?: InterpretationRule[]; disclosure?: Disclosure };
}) {
  return (
    <>
      <label htmlFor={fid(formId, "text")}>Текст</label>
      <textarea id={fid(formId, "text")} name="text" required rows={3} defaultValue={text ?? ""} />
      <div className="pair">
        <div>
          <label htmlFor={fid(formId, "sourceType")}>Источник</label>
          <select id={fid(formId, "sourceType")} name="sourceType" defaultValue={source?.type || "note"}>
            {SOURCE_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={fid(formId, "sourceRef")}>Ссылка</label>
          <input
            id={fid(formId, "sourceRef")}
            name="sourceRef"
            defaultValue={source?.ref ?? ""}
            placeholder="заметка, документ, сообщение"
          />
        </div>
      </div>
      <div className="pair">
        <div>
          <label htmlFor={fid(formId, "sourceDate")}>Дата источника</label>
          <input id={fid(formId, "sourceDate")} name="sourceDate" type="date" defaultValue={source?.date ?? ""} />
        </div>
        <div>
          <label htmlFor={fid(formId, "sourceNote")}>Заметка к источнику</label>
          <input id={fid(formId, "sourceNote")} name="sourceNote" defaultValue={source?.note ?? ""} />
        </div>
      </div>
      <PropertyFields
        formId={formId}
        defaults={defaults}
        groups={groups}
        knownGroups={knownGroups}
        roles={roles}
        principals={principals}
        showGroups
        preserve={preserve}
      />
    </>
  );
}
