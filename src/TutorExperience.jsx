import React from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  Volume2,
  Sparkles,
  Zap,
  Crown,
  Smile,
  Heart,
} from "lucide-react";
import { TUTORS } from "./tutors.js";
import TutorAvatar from "./TutorAvatar.jsx";
import TutorScene from "./TutorScene.jsx";

const MOOD_ICONS = { bud: Heart, blaze: Zap, nova: Crown, pixel: Smile };
export function TutorCards({
  activeTutor,
  onSelect,
  onPreview,
  compact = false,
  speakingId,
}) {
  return (
    <div className={`tutor-cast ${compact ? "cast-compact" : ""}`}>
      {TUTORS.map((tutor, i) => {
        const Icon = MOOD_ICONS[tutor.id];
        return (
          <article
            key={tutor.id}
            className={`tutor-card tutor-${tutor.id} ${activeTutor.id === tutor.id ? "chosen" : ""}`}
            style={{
              "--tutor-color": tutor.color,
              "--tutor-dark": tutor.dark,
              "--tutor-light": tutor.light,
            }}
          >
            <div className="tutor-card-stage">
              <span className="cast-number">0{i + 1} / THE STUDY CREW</span>
              <button
                className="tutor-audition"
                onClick={() => onPreview(tutor)}
                aria-label={
                  speakingId === tutor.id
                    ? `Stop ${tutor.name} preview`
                    : `Hear ${tutor.name}'s personality`
                }
                title={`Hear ${tutor.name}`}
              >
                <Volume2 size={15} />
              </button>
              <button
                className="portrait-select"
                onClick={() => onSelect(tutor)}
                aria-label={`Choose ${tutor.name}`}
              >
                <TutorAvatar tutor={tutor} speaking={speakingId === tutor.id} />
              </button>
              <span className="personality-chip">
                <Icon size={11} />
                {tutor.trait}
              </span>
            </div>
            <div className="tutor-card-details">
              <div>
                <h3>
                  {tutor.name}
                  <span>{tutor.symbol}</span>
                </h3>
                <span className="tutor-role">{tutor.title}</span>
              </div>
              {!compact && <p>{tutor.description}</p>}
              <div className="tutor-best-for">
                <span>BEST FOR</span>
                {tutor.bestFor}
              </div>
              <button
                className={`tutor-choose ${activeTutor.id === tutor.id ? "is-selected" : ""}`}
                onClick={() => onSelect(tutor)}
              >
                {activeTutor.id === tutor.id ? (
                  <>
                    <Check size={14} />
                    Your current tutor
                  </>
                ) : (
                  <>
                    Choose {tutor.name}
                    <ArrowUpRight size={14} />
                  </>
                )}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function TutorShowcase({
  tutor,
  speech,
  onStart,
  onChoose,
  onModels,
  modelName,
}) {
  return (
    <section
      className={`showcase-hero showcase-${tutor.id}`}
      style={{ "--tutor-color": tutor.color, "--tutor-light": tutor.light }}
    >
      <div className="showcase-grid-lines" />
      <div className="showcase-copy">
        <span className="showcase-eyebrow">
          <span /> YOUR SYLLABUS. YOUR PACE. YOUR KIND OF GENIUS.
        </span>
        <h2>
          Big topics.
          <br />
          Bigger <span>personalities.</span>
        </h2>
        <p>
          Meet the study crew that gets you.
          <br />
          Pick your vibe. Bring your syllabus. Make it click.
        </p>
        <div className="showcase-actions">
          <button className="button" onClick={onStart}>
            Let’s study together
            <ArrowUpRight size={17} />
          </button>
          <button className="showcase-secondary" onClick={onChoose}>
            Meet the crew <ArrowRight size={16} />
          </button>
        </div>
        <button className="hero-model-pill" onClick={onModels}>
          <Sparkles size={13} />
          <span>{modelName || "Your AI provider. Your choice."}</span>
          <ArrowUpRight size={12} />
        </button>
      </div>
      <div className="showcase-stage">
        <span className="orbit-label orbit-label-one">
          <span />
          {tutor.trait.toUpperCase()} ENERGY
        </span>
        <span className="showcase-speech">“{tutor.tagline}”</span>
        <TutorScene
          tutor={tutor}
          speaking={speech.speaking && speech.speakerId === tutor.id}
        />
        <button className="selected-tutor-name" onClick={onChoose}>
          <span className="selected-tutor-dot" />
          <strong>{tutor.name}</strong>
          <span>{tutor.mood}</span>
          <ArrowUpRight size={13} />
        </button>
      </div>
      <span className="showcase-spark spark-a">✦</span>
      <span className="showcase-spark spark-b">✳</span>
    </section>
  );
}

export default function TutorsPage({
  tutor,
  onSelect,
  onPreview,
  onStart,
  speech,
}) {
  const Icon = MOOD_ICONS[tutor.id];
  return (
    <div className="tutors-page">
      <div className="cast-page-heading">
        <span className="studio-kicker">
          <span /> THE PERSONALITY LAB
        </span>
        <h1>
          Different brains.
          <br />
          <span>Different kinds of brilliant.</span>
        </h1>
        <p>
          Some days you need a cheerleader. Some days you need a nudge.
          <br />
          Find a personality that makes learning feel like you.
        </p>
        <span className="cast-page-stamp">
          4 personalities.
          <br />
          Zero boring lectures.<span>✦</span>
        </span>
      </div>
      <TutorCards
        activeTutor={tutor}
        onSelect={onSelect}
        onPreview={onPreview}
        speakingId={speech.speaking ? speech.speakerId : null}
      />
      <section
        className={`tutor-detail tutor-${tutor.id}`}
        style={{
          "--tutor-color": tutor.color,
          "--tutor-dark": tutor.dark,
          "--tutor-light": tutor.light,
        }}
      >
        <div className="tutor-detail-stage">
          <TutorScene
            tutor={tutor}
            speaking={speech.speaking && speech.speakerId === tutor.id}
          />
        </div>
        <div className="tutor-detail-copy">
          <span className="personality-chip">
            <Icon size={12} />
            {tutor.mood}
          </span>
          <h2>
            Class is in session.
            <br />
            Meet <span>{tutor.name}.</span>
          </h2>
          <p>{tutor.description}</p>
          <div className="teaching-recipe">
            <span>THE TEACHING RECIPE</span>
            <strong>{tutor.method}</strong>
          </div>
          <div className="detail-actions">
            <button className="button button-purple" onClick={onStart}>
              Study with {tutor.name}
              <ArrowUpRight size={16} />
            </button>
            <button className="text-button" onClick={() => onPreview(tutor)}>
              <Volume2 size={16} />
              Hear my teaching vibe
            </button>
          </div>
          <span className="tutor-safety-note">
            Big personalities. Always on your side.
            <br />
            The tough love targets confusion, never you.
          </span>
        </div>
      </section>
      <div className="cast-footnote">
        <Sparkles size={16} />
        <span>
          Same syllabus. Four ways to make it stick. Switch tutors any time.
        </span>
      </div>
    </div>
  );
}
