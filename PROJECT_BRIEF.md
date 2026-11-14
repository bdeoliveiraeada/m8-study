# M8 Study: Adaptive Study Workspace

## Project idea

Build a web application that helps students practise across multiple subjects with questions matched to their current skill level. The system organises materials by subject and topic, tracks performance by topic, adapts question difficulty, and summarises strengths, accuracy, and topics to revisit. Mathematics is the first populated subject; the exercise model includes a subject field so additional subjects can be added to the same workspace.

This is an adaptive learning tool rather than a rent-style prediction project. It makes data-driven decisions by estimating a student's practice level from their answer history and selecting an appropriate next question. The current Mathematics library contains the SKEMA Global BBA Business and Economics Calculus booklet (2025–26), with topics including matrices, differentiation, exponential and logarithmic functions, optimization, and integration.

The prototype indexes all 84 numbered exercises in the supplied 2025–26 booklet and all 24 exercises in the four supplied 2023/2024 midterm and final papers. The question bank is organised by subject and topic, and the library uses collapsible subject and topic sections. Practice shows rendered source-page images to preserve mathematical notation and multi-part layouts; the full PDFs remain available from the library. Separate solution PDFs are linked where supplied; past-paper PDFs include their worked answers in the same document.

## Problem statement

Students often have difficulty knowing which topics they understand and what to practise next. Fixed worksheets do not respond to a student's progress. This platform gives students organised, subject-specific practice and immediate, topic-specific feedback.

## Intended users

- Students who want guided revision across their subjects.
- A teacher or course administrator who prepares and reviews subject exercise banks.

## Minimum viable product

1. Browse and search exercises grouped by subject and topic.
2. Open each exercise at its original page and reveal a separate worked solution after the AI marks the answer.
3. Let students submit written working for AI marking, compare the result with the worked solution, and correct a mark they believe is wrong.
4. Let students add a private note to an attempt, including an explanation when they challenge a mark.
5. Adjust the next exercise's estimated difficulty using a simple, explainable rule based on recent marked answers.
6. Track performance separately across topics and subjects.
7. Show a progress page with an estimated practice level, accuracy, strengths, topics to revisit, and recent activity.

## Out of scope for the first version

- Claiming to measure a student's complete ability in any subject.
- Automatically generating an unlimited question bank.
- Automatically supporting every course or curriculum without preparing its topic and question data.
- Step-by-step tutoring, guaranteed marking accuracy, or high-stakes assessment.
- Teacher dashboards or social features.

## Exercise data and AI use

Each exercise has a subject, topic label, source type, source, and initial estimated difficulty. Topic IDs should be unique across the workspace because progress is stored by topic. The difficulty labels are a first-pass classification and should be reviewed with instructors or students. The original PDFs preserve question formatting. Multi-part questions require subject-appropriate working, so students can compare the AI's mark with an available solution and challenge an incorrect result.

The supplied answer files do not contain a separate key for every booklet exercise. When a key is available, the AI marker compares the student's work with the exercise and key images. When no key is available, it assesses the answer against the exercise and can return “Needs a second look.” Student corrections and notes are saved in that browser's local storage. They affect that student's progress record, but do not retrain the hosted AI model.

## Recommended approach: local AI marking with rule-based adaptation

The prototype uses two distinct components. The answer marker is a local vision-capable language model served by Ollama: it reads the exercise and the student's written answer, compares them with a supplied solution when available, and returns a structured result of correct, incorrect, or needs review. The local Node server sends images and answer text to Ollama on the same computer. It does not require an OpenAI API key or paid API credits. A student's correction is recorded as an override, not as a training example, so the model does not update its weights from individual feedback.

The adaptive component is a transparent rule, not a trained prediction model. It uses the final mark after any student correction. Maintain a separate history for each topic and:

- move up one difficulty after a chosen streak of correct answers;
- move down one difficulty after a chosen streak of incorrect answers;
- otherwise stay at the current level.

Set sensible minimum and maximum difficulty levels. The prototype starts at Easy, moves up after two consecutive correct answers, and moves down after two consecutive incorrect answers. AI marks can be overridden after solution review, and the corrected result is what affects the adaptive level. Record the answer history so the rule and progress summary can be explained. Call the result an estimated practice level, not a formal assessment of subject ability. The marker can make mistakes, especially on incomplete work or questions without an answer key, so its result remains reviewable.

If the course rubric requires a trained machine-learning model, Bayesian Knowledge Tracing is a possible extension. It estimates the chance that a student has mastered a skill from a sequence of right and wrong answers, but needs more learner data and assumptions than the current MVP rule.

## How to evaluate it

- Confirm exercise and solution links open the right PDF pages.
- Compare AI marks with supplied solutions, including equivalent mathematical notation and incomplete answers.
- Check that student corrections and notes are saved and update accuracy and adaptation.
- Check that difficulty changes follow the documented two-answer rule.
- Check that topic summaries reflect the final marks after any student corrections.
- Run a small usability session with classmates and collect feedback on whether the next-question choices and revision advice make sense.
- Describe the level as an estimate based on the questions attempted, not a formal grade or diagnosis.

## Suggested delivery stages

1. Agree on one course, its topic list, and the first exercise set.
2. Sketch the main screens and agree on the difficulty and mastery rules.
3. Build exercise storage, answering, and feedback.
4. Add per-topic tracking and adaptive question selection.
5. Add the progress summary, validate the Mathematics experience, and prepare topic and question data for another subject.

## Decisions to confirm with the course brief

- Required programming language, framework, and database.
- Whether the rubric accepts a hosted AI answer marker plus a transparent rule-based adaptive component, or requires a separately trained model.
- Whether user accounts are required, or whether a single local student profile is enough for the demonstration.
- Which subject and topic bank should be added after Mathematics.
- Required deliverables and assessment criteria.
