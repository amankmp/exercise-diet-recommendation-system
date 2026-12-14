# Form & Fuel

**Exercise and Diet Recommendation System** is a responsive mini-project website for the Computer Science & Engineering (AI & Data Science) team at Lakshmi Narain College of Technology, Bhopal.

## What works in this prototype

- Responsive project site with reduced-motion support and simple section reveals.
- Profile form with age, body measurements, activity, goal, eating pattern, allergies, training setting, experience and equipment.
- BMI and Mifflin–St Jeor resting energy estimates with activity and goal adjustments.
- Age and safety screening before recommendations are shown.
- Meal suggestions filtered by diet and declared allergens, and a seven-day home or gym routine filtered by setting and equipment.
- Meal feedback that affects later rankings, saved plans, and clear-data controls using this browser's local storage.
- Food search using USDA FoodData Central, representative Wikimedia Commons photos, gram-based logging, local daily diaries and a nutrition chart with clearly labeled reference targets.

FoodData Central search uses the published DEMO_KEY with a local request cap; production traffic should use a server-side proxy and a project-owned key. Photos are representative Wikimedia Commons images, with attribution links shown beside them.

The report describes a proposed Flask, scikit-learn and MySQL architecture. This deliverable is a front-end prototype: it uses a small hand-curated demonstration catalog and browser local storage. It does not implement account registration, a Flask API, MySQL persistence, administrator tools, or a validated clinical recommendation model. Saved data stays in the current browser and is not synced between devices.

## Run locally

Open index.html in a current browser, or serve the folder with any static file server. For example:

    npx serve .

No build step or dependency installation is required for the website itself.

## Publish with GitHub Pages

The workflow at .github/workflows/pages.yml publishes the static site whenever a commit reaches main.

1. In repository Settings → Pages, set the build and deployment source to GitHub Actions.
2. Open the Actions tab and wait for Deploy static site to GitHub Pages to finish.
3. GitHub Pages will show the published URL under Settings → Pages and in the workflow deployment environment.

## Health and privacy note

This prototype provides general wellness guidance only. BMI and calorie calculations are estimates and do not replace advice from a doctor, registered dietitian or qualified trainer. The prototype does not generate a plan for users outside the report's 18–30 age range or when a listed medical screening condition is selected. A low BMI does not receive a calorie-reduction target. Allergy and diet choices are hard filters in the demonstration meal list. Avoid entering identifying information; saved profile values and feedback stay in this browser's local storage until cleared.

## Project team

- Aryan Shivhare — Frontend, dashboard and charts
- Aman Patel — Login, database and APIs
- Mohd Shafin Ansar — Calorie calculator and diet recommender
- Niharika Sahu — Exercise recommender and feedback

Under the supervision of **Prof. Arbind Kumar Singh**.
