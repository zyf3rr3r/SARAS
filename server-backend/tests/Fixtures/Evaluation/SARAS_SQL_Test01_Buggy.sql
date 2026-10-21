-- SARAS Database Test 01: Intentionally buggy demonstration submission
-- Bug 1: full_name column has the wrong maximum length (50, not 100).
-- Bug 2: WHERE and ORDER BY do not match the assigned query.
CREATE TABLE students (
    student_id INT NOT NULL PRIMARY KEY,
    full_name VARCHAR(50) NOT NULL,
    year_level INT NOT NULL
);

INSERT INTO students (student_id, full_name, year_level) VALUES
    (104, 'Dan Lim', 3),
    (103, 'Cara Reyes', 2),
    (101, 'Ana Cruz', 1),
    (102, 'Ben Santos', 2);

SELECT student_id, full_name
FROM students
WHERE year_level >= 2
ORDER BY student_id DESC;
