import Database from 'better-sqlite3';
const db = new Database('platform.db');

console.log("--- Exams Table ---");
console.log(db.prepare("PRAGMA table_info(exams)").all());

console.log("\n--- Exam Results Table ---");
console.log(db.prepare("PRAGMA table_info(exam_results)").all());

console.log("\n--- Questions Table ---");
console.log(db.prepare("PRAGMA table_info(questions)").all());

console.log("\n--- Lessons Table ---");
console.log(db.prepare("PRAGMA table_info(lessons)").all());

console.log("\n--- Question Options Table ---");
console.log(db.prepare("PRAGMA table_info(question_options)").all());
