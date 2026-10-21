-- SARAS Database Test 01: Correct demonstration submission
-- Task: create the students table, insert four records, and list 2nd-year students.
CREATE TABLE students (
    student_id INT NOT NULL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    year_level INT NOT NULL
);

-- Insert out of ID order so ORDER BY is meaningfully tested.
INSERT INTO students (student_id, full_name, year_level) VALUES
    (104, 'Dan Lim', 3),
    (103, 'Cara Reyes', 2),
    (101, 'Ana Cruz', 1),
    (102, 'Ben Santos', 2);

SELECT student_id, full_name
FROM students
WHERE year_level = 2
ORDER BY student_id ASC;
