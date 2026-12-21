# Breadcrumbs
### A Personalized and Social Travel Planning Platform

**Hunter College – City University of New York**  
Computer Science Capstone Project | Fall 2026

## 1. Project Overview

Breadcrumbs is a full-stack web application developed to enhance the way individuals discover, explore, and experience New York City. The application integrates personalized recommendations, itinerary planning, social networking, and digital memory preservation into a centralized platform.

Traditional travel platforms often focus on individual aspects of travel, such as destination recommendations or itinerary organization. Breadcrumbs combines these functionalities with social interaction, allowing users to plan experiences, connect with friends, and document their journeys within a single application.

The project emphasizes usability, personalization, and collaboration while applying fundamental software engineering principles to the development of a real-world application.

## 2. Project Objectives

- Provide personalized recommendations based on individual preferences and interests.
- Simplify the discovery and organization of destinations throughout New York City.
- Support itinerary creation and management.
- Facilitate social interaction through user connections and friendships.
- Allow users to document and preserve personal experiences.
- Develop a maintainable and scalable full-stack application.
- Create an intuitive and responsive user interface.

## 3. Core Features

### 3.1 User Authentication and Account Management

Breadcrumbs incorporates a user authentication system that allows individuals to register, log in, and access personalized content. Input validation and session-based authentication support account security and restrict unauthorized access to protected routes.

### 3.2 Personalized Recommendations

The recommendation feature assists users in discovering destinations and activities based on their preferences. Users can explore various categories, including restaurants, cafés, tourist attractions, and recreational activities throughout New York City.

This functionality aims to reduce the time and effort associated with researching destinations across multiple platforms.

### 3.3 Itinerary Management

The itinerary builder allows users to create and manage personalized travel plans, add or remove destinations, and organize activities according to their interests and travel preferences.

### 3.4 User Profile

The profile page serves as a centralized dashboard where users can access their personal information, saved destinations, social connections, and travel memories.

The interface was designed to provide consistent navigation between features while maintaining a cohesive visual identity.

### 3.5 Social Connectivity and Friends Map

Breadcrumbs incorporates social networking functionality to encourage interaction between users. The friendship system supports user discovery, friend requests, and the management of social connections.

The Friends Map interface introduces a geographic component to the social experience, establishing a foundation for future real-time location-sharing functionality.

### 3.6 Saved Destinations

Users can save locations of interest for future reference, maintaining a personalized collection of destinations without having to repeatedly search for them.

### 3.7 My Memories

The My Memories feature provides users with a digital archive for documenting and preserving their experiences.

Its functionality includes:

- Creating and organizing personal memories.
- Uploading and viewing photographs.
- Filtering memories by collections and friends.
- Viewing images through interactive modal components.
- Adding comments to memories.
- Organizing previous travel experiences.

Considering the storage limitations associated with the project's development resources, the application was designed to accommodate a maximum of six photographs per memory and thirty photographs per user.

## 4. Technology Stack

| Component | Technology |
|---|---|
| Frontend Framework | React |
| Frontend Build Tool | Vite |
| Programming Language | JavaScript |
| Markup and Styling | HTML and CSS |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| Database | PostgreSQL |
| Database Hosting | Supabase |
| Object-Relational Mapping | Prisma ORM |
| HTTP Client | Axios |
| UI/UX Design | Figma |
| Version Control | Git and GitHub |
| Development Environment | Visual Studio Code |

## 5. System Architecture

Breadcrumbs follows a client-server architecture that separates presentation, application logic, and data management responsibilities.

### Frontend

The frontend was developed using React, allowing the application to utilize reusable components and dynamically render content based on user interactions and application state.

### Backend

The backend was implemented using Node.js and Express.js. It manages API requests, authentication, application logic, and communication with the database.

### Database

PostgreSQL, hosted through Supabase, is used to store and manage application data. Prisma ORM facilitates database operations and provides a structured approach to managing relationships between users, friendships, itineraries, saved destinations, and memories.

### Frontend and Backend Communication

Axios facilitates communication between the frontend and backend through HTTP requests. API endpoints allow frontend components to retrieve, create, and update application data.

The separation of these architectural layers improves code organization, maintainability, and the potential for future expansion.

## 6. Installation and Configuration

### Prerequisites

- Node.js and npm
- Git
- Access to the configured Supabase database
- Required environment variables

### Repository Setup

Clone the project repository:

```bash
git clone https://github.com/jiyuua/breadcrumbs.git
cd breadcrumbs
```

### Backend Configuration

From the repository root, navigate to the backend directory and install the required dependencies.

```bash
cd breadcrumbs-site/backend
npm install
npx prisma generate
npm run dev
```

### Frontend Configuration

Open a separate terminal in the repository root and execute the following commands:

```bash
npm install
npm run dev
```

### Environment Variables

The backend requires a `.env` configuration file containing the appropriate database connection information, authentication configuration, and any necessary API credentials.

Configure these values before starting the backend. Sensitive credentials should not be committed to the repository.

After successfully starting both development servers, access the application through the local URL provided by the frontend server.

## 7. Software Development Process

The development of Breadcrumbs followed an iterative and collaborative approach. The project was divided into multiple stages, including requirements analysis, interface design, frontend development, backend implementation, database integration, and testing.

Figma was utilized during the design phase to establish the application's visual structure and user experience. Git and GitHub supported version control, collaborative development, and the integration of individual contributions.

Throughout the semester, team members continuously evaluated existing functionality, identified technical issues, and refined features according to project requirements, available resources, and time constraints.

## 8. Technical Challenges and Solutions

### Authentication and Protected Routes

Implementing authentication required coordination between frontend components, backend endpoints, and session management. Debugging these interactions helped ensure that protected pages were accessible only to authenticated users.

### Database Integration

Configuring PostgreSQL, Supabase, and Prisma required careful management of database schemas, relationships, environment variables, and generated Prisma clients.

### API Integration

Connecting frontend components to backend services presented challenges related to endpoint configuration, data retrieval, and error handling. Axios was utilized to facilitate communication between the application layers.

### Storage Limitations

The limitations of the available storage resources required the team to establish restrictions on photograph uploads. These restrictions helped balance application functionality with infrastructure constraints.

### User Interface Consistency

Maintaining consistent styling and navigation across independently developed components required ongoing collaboration and refinement throughout the development process.

These challenges strengthened the team's understanding of full-stack development, debugging methodologies, system integration, and collaborative software engineering.

## 9. Team Members and Contributions

Breadcrumbs was developed collaboratively by four team members, with responsibilities distributed across frontend development, backend services, database management, user experience design, and system integration.

### Raissa — Frontend Development

- Designed and implemented the sign-up page, including input validation using regular expressions.
- Developed and refined the user profile interface and My Memories page.
- Developed interactive photo-viewing, filtering, and commenting components.
- Worked on frontend integration with backend API endpoints using Axios.
- Contributed to the Friends Map interface and interactive map components.
- Participated in debugging, testing, and feature integration.
- Demonstrated the profile page during the final project presentation.

### Katherin — Frontend Development and Account Integration

- Contributed to the design and implementation of the login page and authentication interface.
- Worked on connecting account-related functionality with the profile and other application pages.
- Collaborated on frontend development for profile-related features, including preferences, saved destinations, and memories.
- Contributed to integration planning, interface consistency, and application testing.

### Jin — Authentication, Recommendations, and System Integration

- Worked on login and sign-up integration, session validation, and protected routes.
- Contributed to frontend and backend communication and authentication testing.
- Worked on the friendship system, including user search and friend-request functionality.
- Contributed to recommendation and itinerary integration, including destination selection and management.
- Participated in debugging and testing application workflows.

### Omar — Backend Development and Database Management

- Established backend infrastructure using Node.js and Express.js.
- Contributed to PostgreSQL database configuration through Supabase and database modeling with Prisma ORM.
- Worked on backend authentication and account management functionality.
- Implemented backend image-upload functionality and contributed to memory-related services.
- Worked on map functionality and route-planning development.
- Participated in backend integration and testing.

### Collaborative Contributions

All team members contributed to project planning, version control, debugging, feature integration, and refinement of the application throughout the semester.

Responsibilities frequently overlapped as the team coordinated frontend and backend development. Real-time location sharing and advanced route planning remained areas for future development.

## 10. Project Limitations

Although Breadcrumbs establishes the foundation for a functional travel planning platform, certain features were limited by the project's development timeline and available infrastructure.

These limitations include:

- Limited photograph storage capacity.
- Incomplete real-time location-sharing functionality.
- Limited map-based navigation and route optimization.
- Opportunities for further recommendation personalization.
- The need for additional performance and accessibility testing.

## 11. Future Development

Potential improvements to Breadcrumbs include:

- Implementing real-time location sharing between friends.
- Developing more advanced recommendation algorithms.
- Integrating route optimization and navigation services.
- Supporting collaborative itinerary editing.
- Introducing real-time notifications.
- Expanding cloud storage capabilities.
- Improving accessibility and mobile responsiveness.
- Conducting comprehensive usability and performance testing.
- Deploying the application for public use.

These enhancements would contribute to the scalability, functionality, and overall user experience of the platform.

## 12. Conclusion

Breadcrumbs represents the practical application of computer science and software engineering concepts through the development of a full-stack web application.

The project demonstrates how frontend development, backend services, database management, authentication, and user-centered design can be integrated to address a real-world problem.

Throughout the development process, the team gained valuable experience in collaborative programming, version control, technical problem-solving, system architecture, and project management.

The challenges encountered also highlighted the importance of adaptability, communication, and effective decision-making within a software development environment.

Ultimately, Breadcrumbs establishes a foundation for a platform that transforms traditional travel planning into a more personalized, interactive, and socially connected experience.

## 13. Acknowledgments

This project was developed as part of the Computer Science Capstone course at Hunter College, City University of New York, during the Fall 2026 semester.
