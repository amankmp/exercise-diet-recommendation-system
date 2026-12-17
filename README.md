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
- Responsive account page at `account.html` with registration, sign-in, profile editing, sign-out and account deletion.
- Express API with PostgreSQL profiles, Argon2id password hashes, PostgreSQL-backed sessions, rate limits and input validation.

FoodData Central search uses the published DEMO_KEY with a local request cap; production traffic should use a server-side proxy and a project-owned key. Photos are representative Wikimedia Commons images, with attribution links shown beside them.

The report describes a proposed Flask, scikit-learn and MySQL architecture. The account API here is a separate Node.js and PostgreSQL implementation. The planner, feedback, saved plans and food diary still use this browser's local storage; they are not currently synced to the account or between devices. The recommendation catalog remains a demonstration and is not a clinically validated model.

## Run locally

The planner can be opened as a static site, but account creation and sign-in need the backend and database. For a full local run, install Node.js 20 or newer and PostgreSQL, create a database, then:

    npm install
    copy .env.example .env
    npm start

Set `DATABASE_URL` in `.env` to your PostgreSQL connection string and use a long random `SESSION_SECRET`. Then open `http://localhost:3000/account.html`.

## Hosting

GitHub Pages can publish the static pages, but it cannot run the Node.js API or PostgreSQL database. `render.yaml` describes a Render web service and PostgreSQL database; connecting the repository to Render and creating that Blueprint deploys the complete application on one origin. Review the service plans and pricing in Render before confirming creation, because the declared resources may be paid. Render serves the website and API from one host, so the account page and session cookie use the same origin.

The GitHub Pages workflow remains for static previews; account actions show a backend-required message there until the Node service is deployed.

## Health and privacy note

This project provides general wellness guidance only. BMI and calorie calculations are estimates and do not replace advice from a doctor, registered dietitian or qualified trainer. A low BMI does not receive a calorie-reduction target. Allergy and diet choices are hard filters in the demonstration meal list. The account stores name, phone, email and fitness profile information in PostgreSQL, including optional injury and allergy notes. Deploy it only to an account and database you control, keep credentials private, and review privacy requirements for your course and intended users before collecting real health information. Users can delete their stored account on the account page.

## Project team

- Aryan Shivhare — Frontend, dashboard and charts
- Aman Patel — Login, database and APIs
- Mohd Shafin Ansar — Calorie calculator and diet recommender
- Niharika Sahu — Exercise recommender and feedback

Under the supervision of **Prof. Arbind Kumar Singh**.
