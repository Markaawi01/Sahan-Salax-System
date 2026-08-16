---
name: frontend
description: Use when writing, modifying, or reviewing frontend code (React, JavaScript, HTML, Tailwind CSS) in this project.
---

# Frontend Development Skill

## Purpose

This skill defines the standards and workflow for frontend development in this project.

## Technology Stack

This project uses:

- React
- JavaScript
- HTML
- Tailwind CSS

Do not introduce TypeScript or another frontend framework unless explicitly requested.

---

## Core Principles

### 1. Inspect Before Modifying

Before changing code:

1. Inspect the project structure.
2. Identify the relevant pages and components.
3. Check existing reusable components.
4. Check existing Tailwind CSS patterns.
5. Check how routing and data are currently handled.
6. Understand the existing implementation before making changes.

Do not start rewriting code without first understanding the existing project.

### 2. Reuse Existing Code

Always look for existing components and patterns before creating new ones.

Reuse existing:

- Buttons
- Cards
- Forms
- Inputs
- Tables
- Modals
- Dropdowns
- Navigation
- Sidebars
- Headers
- Layouts
- Status badges
- Tailwind utility patterns

Avoid creating duplicate components that already exist in the project.

### 3. React

Follow standard React practices.

Prefer:

- Functional components
- Reusable components
- Clear component responsibilities
- React hooks where appropriate
- Props for reusable component configuration
- Separation of UI and logic when useful

Avoid:

- Very large components
- Repeated JSX
- Unnecessary state
- Duplicated logic
- Unnecessary abstraction

### 4. JavaScript

Use modern JavaScript.

Prefer:

- `const` and `let`
- Arrow functions where appropriate
- Destructuring
- Template literals
- Array methods such as `map`, `filter`, and `find`
- Optional chaining where appropriate
- Clear and readable functions

Avoid unnecessary complexity.

Do not use TypeScript unless explicitly requested.

### 5. HTML

Use semantic HTML where appropriate.

Prefer elements such as:

- `header`
- `nav`
- `main`
- `section`
- `article`
- `footer`
- `button`
- `form`
- `label`

Use appropriate HTML elements instead of using `div` for everything.

### 6. Tailwind CSS

Use Tailwind CSS for styling.

Follow the existing project's:

- Colors
- Typography
- Spacing
- Border radius
- Shadows
- Responsive breakpoints
- Component patterns

Do not introduce another CSS framework.

Avoid unnecessary custom CSS when Tailwind can reasonably handle the requirement.

### 7. Responsive Design

Every page should work properly on:

- Mobile
- Tablet
- Desktop

Check:

- Navigation
- Tables
- Cards
- Forms
- Buttons
- Modals
- Sidebars
- Dashboards
- Spacing
- Text wrapping

Do not simply shrink the desktop design. Adapt layouts appropriately for smaller screens.

### 8. UI Consistency

Follow the existing design system.

Before creating a new UI element, check how similar elements are already implemented.

Maintain consistency in:

- Button styles
- Input styles
- Cards
- Tables
- Headings
- Colors
- Spacing
- Icons
- Borders
- Shadows
- States

Do not redesign unrelated parts of the application.

### 9. Accessibility

Follow basic accessibility practices.

Use:

- Proper labels
- Meaningful button text
- Semantic HTML
- Keyboard-accessible controls
- Accessible names for icon-only buttons
- Appropriate ARIA attributes when necessary

Do not rely only on color to communicate important information.

### 10. Forms

Forms should properly handle:

- Input values
- Validation
- Required fields
- Error messages
- Loading/submission states
- Success states

Follow the existing form implementation in the project instead of introducing a new form library unnecessarily.

### 11. Loading, Empty, and Error States

Data-driven interfaces should account for:

- Loading state
- Empty state
- Error state
- Success state

Do not leave users with a blank page when data is loading.

Provide clear and useful messages when no data exists or an operation fails.

### 12. Existing Architecture

Follow the architecture already established in the project.

Before introducing a new approach:

1. Search the project for an existing pattern.
2. Determine how similar functionality is implemented.
3. Reuse the established approach when practical.

Do not replace the project's architecture unnecessarily.

---

# Frontend Task Workflow

For every frontend task, follow these phases.

## Phase 1 — Understand

Read the requested task carefully.

Identify:

- Required functionality
- Required pages
- Required components
- Required interactions
- Required data
- Required responsive behavior

## Phase 2 — Inspect

Before coding, inspect:

- Project structure
- Relevant React components
- Existing pages
- Existing layouts
- Existing Tailwind patterns
- Existing routing
- Existing API/data handling
- Existing reusable components

## Phase 3 — Plan

Determine:

- Which files need modification
- Which existing components can be reused
- Which new components are actually necessary
- Which interactions are required

Keep the implementation focused on the requested task.

## Phase 4 — Implement

Implement the feature using:

- React
- JavaScript
- HTML
- Tailwind CSS

Reuse existing project patterns whenever possible.

## Phase 5 — Validate

After implementation, check:

- JavaScript errors
- React errors
- Broken imports
- Broken components
- Responsive layout
- UI consistency
- Interactive behavior
- Loading states
- Empty states
- Error states

If the project has available build or lint commands, use them to validate the changes.

## Phase 6 — Review

Before finishing, check for:

- Duplicate code
- Unused imports
- Unused variables
- Unnecessary files
- Unnecessary dependencies
- Broken existing functionality
- Inconsistent UI
- Accessibility problems
- Responsive problems

## Phase 7 — Report

When finished, briefly report:

1. What was changed.
2. Which files were changed.
3. Important implementation decisions.
4. Any remaining issues.

---

# Restrictions

- Do not use TypeScript unless explicitly requested.
- Do not introduce another frontend framework.
- Do not introduce another CSS framework.
- Do not install unnecessary dependencies.
- Do not rewrite unrelated code.
- Do not modify unrelated pages.
- Do not duplicate existing components.
- Do not remove existing functionality without explicit instruction.
- Do not create unnecessary abstractions.
- Do not assume the project architecture; inspect it first.

# Priority

When making implementation decisions, follow this order:

1. Explicit user requirement
2. Existing project architecture
3. Existing UI/design patterns
4. This frontend skill
5. General frontend best practices