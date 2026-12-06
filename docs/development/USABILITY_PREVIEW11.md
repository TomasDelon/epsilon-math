# Preview.11: answer expectations and learner usability

Date: 6 December 2026 (Europe/Paris).

Status: implementation in progress. This document will record actual validation and the exact installable source before delivery. No new owner visual approval or physical-Mac acceptance is implied.

## Authorization and scope

The owner asked whether an unfamiliar learner could tell when to give only a result and when to write reasoning, then authorized the proposed usability work with “let’s go.” This is an additive preview over `b2b4e9dd190ed1144297e9edabedbc21f072f2c7`. The approved four-tab shell, yellow palette, activity IDs, original question boundaries, original stable release and existing progress meanings remain preserved.

The earlier automated gates established technical behavior. They did not establish first-time learner usability. The earlier completion ledger is extended by this usability checkpoint.

## Required improvements

- Show a compact response expectation before entry for course, algebra preview, figure practice, compound and exam questions. Distinguish final answers, complete sets, calculations, justification, tables, quantities and drawings.
- Make empty mathematical fields visibly writable and explain Text, quotes and Enter through optional contextual writing tips. Typing guidance is not mathematical help and never adds support or mastery.
- Distinguish Check answer, Review answer, Compare my answer and Show solution. Use Save and leave for resumable course/compound/exam attempts, keeping Submit paper as the exam submission action.
- Preserve natural wrapping for paragraphs. Use the existing MathLive editor for calculations within the same manually reviewed written answer. Do not force long prose into horizontally scrolling mathematical fields.
- Use plain language in course progress and feedback. Keep wrong, incomplete, unverified and presentation advice distinct.
- Preserve original answer strings and completed records. New mixed written answers use a small versioned string representation within existing bounded text fields and remain manual evidence.

## Acceptance criteria

- Required response is visible before a learner submits anything, without revealing calculation steps.
- A learner can find the empty input, write text and mathematics, understand line continuation and leave/resume without a separate external manual.
- Long paragraphs wrap at narrow widths; mathematical working uses the reused editor. Keyboard navigation, text mode, manual review and saved revisions remain functional.
- Completed papers show no correction during the attempt, and leaving does not submit.
- Existing plain answers retain exact bytes when opened or resumed without editing. Prose and mathematical rows survive autosave/restart and show correctly in retained submissions.
- New tests pass in actual development and exact packaged Electron on Linux/macOS, alongside the original stable regression.
- Owner reviews the concrete candidate. A first-time learner trial and intended physical Mac acceptance remain separate from automated checks.

## Evidence

Pending final source, package hashes, reports and CI results.
