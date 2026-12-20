"use client";

import { useActionState, useMemo, useState } from "react";
import { levelUp, type LevelUpChoices, type LevelUpState } from "@/app/actions/levelup";
import { ChipPicker, Section, SpellPicker } from "@/components/wizard/ui";
import { MASTERABLE_WEAPONS, alwaysPreparedSpells, finalScores, proficientSkills, validateBuild, type CharacterBuild } from "@/rules/build";
import { CLASS_BY_ID, SCHOLAR_SKILLS, atLevel, averageHitDie, evokerBonusSpells, maxSpellLevel } from "@/rules/classes";
import { ABILITIES, MAX_ABILITY_SCORE, SKILL_BY_ID, abilityMod, signed } from "@/rules/core";
import { MASTERIES } from "@/rules/equipment";
import { computeSheet } from "@/rules/sheet";
import { ALL_SPELLS, SPELL_BY_ID } from "@/rules/spells";
import type { AbilityId } from "@/rules/types";

export function LevelUpWizard({ campaignId, characterId, build, level }: { campaignId: string; characterId: string; build: CharacterBuild; level: number }) {
  const next = level + 1;
  const cls = CLASS_BY_ID[build.class]!;
  const sc = cls.spellcasting;
  const [state, action, pending] = useActionState<LevelUpState, FormData>(levelUp.bind(null, campaignId, characterId), undefined);

  const always = alwaysPreparedSpells(build, next);
  const [hpMethod, setHpMethod] = useState<"average" | "roll">("average");
  const [asiMode, setAsiMode] = useState<"two" | "split">("two");
  const [asiPick, setAsiPick] = useState<AbilityId[]>([]);
  const [cantrips, setCantrips] = useState(build.cantrips);
  const [spellbook, setSpellbook] = useState(build.spellbook);
  // Domänenzauber, die neu dazukommen, fallen aus den vorbereiteten Zaubern heraus (sie sind ohnehin vorbereitet)
  const [prepared, setPrepared] = useState(build.prepared.filter((id) => !always.includes(id)));
  const [masteries, setMasteries] = useState(build.weaponMasteries);
  const [scholar, setScholar] = useState(build.scholarSkill);

  const asi: Partial<Record<AbilityId, number>> | undefined =
    next === 4 ? Object.fromEntries(asiPick.map((a) => [a, asiMode === "two" ? 2 : 1])) : build.asi;

  const choices: LevelUpChoices = { hpMethod, asi, cantrips, spellbook, prepared, weaponMasteries: masteries, scholarSkill: scholar };
  const preview: CharacterBuild = useMemo(
    () => ({
      ...build,
      hpGains: [...(build.hpGains ?? []), averageHitDie(cls.hitDie)],
      asi,
      cantrips,
      spellbook,
      prepared,
      weaponMasteries: masteries,
      scholarSkill: cls.id === "wizard" ? scholar : build.scholarSkill,
    }),
    [build, cls, asi, cantrips, spellbook, prepared, masteries, scholar],
  );
  const issues = validateBuild(preview, { level: next, rolledValues: build.abilityMethod === "roll" ? ABILITIES.map((a) => build.baseScores[a.id]) : null });
  const before = computeSheet(build, level);
  const after = issues.length === 0 ? computeSheet(preview, next) : null;

  const newFeatures = [...cls.features, ...(next >= 3 ? cls.subclass.features : [])].filter((f) => f.level === next);
  const conMod = abilityMod(finalScores(preview).con);

  // Zauber
  const maxGrade = sc ? maxSpellLevel(sc, next) : 0;
  const newGrade = sc && maxGrade > maxSpellLevel(sc, level) ? maxGrade : 0;
  const cantripCount = sc ? atLevel(sc.cantrips, next) + (cls.id === "cleric" && build.divineOrder === "thaumaturge" ? 1 : 0) : 0;
  const spellbookSize = sc?.spellbook ? atLevel(sc.spellbook, next) + evokerBonusSpells(next) : 0;
  const preparedCount = sc ? atLevel(sc.prepared, next) : 0;
  const listSpells = (min: number, max: number) => ALL_SPELLS.filter((s) => sc && s.lists.includes(sc.list) && s.level >= min && s.level <= max).map((s) => s.id);
  const newMasteries = atLevel(cls.weaponMasteries, next) > atLevel(cls.weaponMasteries, level);

  const scores = finalScores({ ...build, asi: undefined });

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="choices" value={JSON.stringify(choices)} />

      <Section title={`Neu auf Stufe ${next}`}>
        <ul className="space-y-2">
          {next === 3 && (
            <li>
              <span className="badge badge-ember mr-2">Unterklasse</span>
              <span className="font-semibold">{cls.subclass.name}</span> – <span className="text-muted">{cls.subclass.summary}</span>
            </li>
          )}
          {newFeatures.map((f) => (
            <li key={f.name}>
              <span className="font-semibold">{f.name}:</span> <span className="text-muted">{f.summary}</span>
            </li>
          ))}
          {next === 5 && <li className="text-muted">Dein Übungsbonus steigt auf +3. Schadens-Zaubertricks würfeln doppelt so viele Würfel.</li>}
          {always.filter((id) => !alwaysPreparedSpells(build, level).includes(id)).length > 0 && (
            <li className="text-muted">
              Immer vorbereitet ab jetzt:{" "}
              {always
                .filter((id) => !alwaysPreparedSpells(build, level).includes(id))
                .map((id) => SPELL_BY_ID[id]?.name ?? id)
                .join(", ")}
            </li>
          )}
        </ul>
      </Section>

      <Section title="Trefferpunkte" hint={`Trefferwürfel W${cls.hitDie}, dazu dein KO-Modifikator (${signed(conMod)}), mindestens 1.`}>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="choice" aria-pressed={hpMethod === "average"} onClick={() => setHpMethod("average")}>
            <span className="font-semibold">Durchschnitt: {averageHitDie(cls.hitDie)}</span>
            <span className="hint mt-1 block">Sicher und fair.</span>
          </button>
          <button type="button" className="choice" aria-pressed={hpMethod === "roll"} onClick={() => setHpMethod("roll")}>
            <span className="font-semibold">Würfeln: 1W{cls.hitDie}</span>
            <span className="hint mt-1 block">Gewürfelt wird beim Speichern auf dem Server – das Ergebnis gilt.</span>
          </button>
        </div>
      </Section>

      {next === 4 && (
        <Section title="Attributswerterhöhung" hint={`Höchstens ${MAX_ABILITY_SCORE} pro Attribut.`}>
          <div className="mb-3 flex flex-wrap gap-2">
            <button type="button" className="chip" aria-pressed={asiMode === "two"} onClick={() => { setAsiMode("two"); setAsiPick(asiPick.slice(0, 1)); }}>
              +2 auf ein Attribut
            </button>
            <button type="button" className="chip" aria-pressed={asiMode === "split"} onClick={() => setAsiMode("split")}>
              +1 auf zwei Attribute
            </button>
          </div>
          <ChipPicker
            options={ABILITIES.map((a) => ({ id: a.id, label: `${a.name} ${scores[a.id]}` }))}
            selected={asiPick}
            max={asiMode === "two" ? 1 : 2}
            blocked={Object.fromEntries(ABILITIES.filter((a) => scores[a.id] + (asiMode === "two" ? 2 : 1) > MAX_ABILITY_SCORE).map((a) => [a.id, "Schon am Maximum"]))}
            onChange={setAsiPick}
          />
        </Section>
      )}

      {newMasteries && (
        <Section title={`Waffenmeisterschaft (${atLevel(cls.weaponMasteries, next)})`} hint="Eine weitere Waffe kommt dazu.">
          <ChipPicker
            options={MASTERABLE_WEAPONS(cls.id).map((w) => ({ id: w.id, label: `${w.name} · ${MASTERIES[w.mastery].name}` }))}
            selected={masteries}
            max={atLevel(cls.weaponMasteries, next)}
            onChange={setMasteries}
          />
        </Section>
      )}

      {cls.id === "wizard" && next === 2 && (
        <Section title="Gelehrter" hint="Expertise in einer geübten Fertigkeit.">
          <ChipPicker
            options={SCHOLAR_SKILLS.filter((s) => proficientSkills(build).includes(s)).map((s) => ({ id: s, label: SKILL_BY_ID[s].name }))}
            selected={scholar ? [scholar] : []}
            max={1}
            onChange={(v) => setScholar(v[0])}
          />
        </Section>
      )}

      {sc && (
        <>
          {newGrade > 0 && <p className="card mt-6 border-ember">Neu: Zauberplätze des {newGrade}. Grades – du kannst jetzt Zauber dieses Grades wählen.</p>}

          {cantripCount > build.cantrips.length && (
            <Section title={`Zaubertricks (${cantripCount})`} hint="Ein neuer Zaubertrick kommt dazu.">
              <SpellPicker ids={listSpells(0, 0)} selected={cantrips} max={cantripCount} onChange={setCantrips} />
            </Section>
          )}

          {sc.spellbook && (
            <Section
              title={`Zauberbuch (${spellbookSize})`}
              hint={`Neue Zauber bis zum ${maxGrade}. Grad.${evokerBonusSpells(next) > 0 ? ` Hervorrufer: Mindestens ${evokerBonusSpells(next)} davon müssen Hervorrufungen sein.` : ""} Vorhandene Zauber bleiben im Buch.`}
            >
              <SpellPicker
                ids={listSpells(1, maxGrade).filter((id) => !build.spellbook.includes(id))}
                selected={spellbook.filter((id) => !build.spellbook.includes(id))}
                max={Math.max(0, spellbookSize - build.spellbook.length)}
                onChange={(added) => {
                  const nextBook = [...build.spellbook, ...added];
                  setSpellbook(nextBook);
                  setPrepared(prepared.filter((id) => nextBook.includes(id)));
                }}
              />
            </Section>
          )}

          <Section title={`Vorbereitete Zauber (${preparedCount})`} hint={sc.spellbook ? "Aus deinem Zauberbuch." : always.length ? "Domänenzauber zählen nicht mit." : undefined}>
            <SpellPicker
              ids={(sc.spellbook ? spellbook : listSpells(1, maxGrade)).filter((id) => !always.includes(id) && (SPELL_BY_ID[id]?.level ?? 0) <= maxGrade)}
              selected={prepared}
              max={preparedCount}
              onChange={setPrepared}
            />
          </Section>
        </>
      )}

      <div className="card mt-6 space-y-2">
        <p className="font-semibold">Vorschau Stufe {next}</p>
        {after ? (
          <p className="text-muted">
            Trefferpunkte {before.hpMax} → {after.hpMax}
            {hpMethod === "roll" ? " (mit Durchschnitt gerechnet – gewürfelt wird beim Speichern)" : ""} · Übungsbonus {signed(after.proficiencyBonus)}
          </p>
        ) : (
          <ul className="error list-disc space-y-1 pl-5">
            {issues.map((i, n) => (
              <li key={n}>{i.message}</li>
            ))}
          </ul>
        )}
        {state?.error && (
          <div className="error" role="alert">
            <p>{state.error}</p>
            {state.issues && (
              <ul className="list-disc pl-5">
                {state.issues.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <button className="btn btn-primary w-full" disabled={pending || issues.length > 0}>
          {pending ? "Steige auf …" : `Auf Stufe ${next} aufsteigen`}
        </button>
      </div>
    </form>
  );
}
