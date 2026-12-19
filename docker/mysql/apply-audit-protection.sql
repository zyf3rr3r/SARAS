-- SARAS MySQL 8 Database-Level Audit & Provenance Protection
-- Run by a database administrator AFTER `php artisan migrate` against the target SARAS schema.
-- Enforces:
--   1. Append-only BEFORE UPDATE / BEFORE DELETE triggers on `audit_logs`,
--      `score_adjustment_histories`, and `ai_evaluation_attempts`.
--   2. Least-privilege runtime credentials (`saras_app`@`%`) with SELECT/INSERT/UPDATE/DELETE
--      only on operational tables, and strictly SELECT + INSERT only on the three append-only tables
--      (no UPDATE, DELETE, DROP, ALTER, FILE, or GRANT OPTION).

DROP TRIGGER IF EXISTS trg_audit_logs_no_update;
DROP TRIGGER IF EXISTS trg_audit_logs_no_delete;
DROP TRIGGER IF EXISTS trg_score_adj_no_update;
DROP TRIGGER IF EXISTS trg_score_adj_no_delete;
DROP TRIGGER IF EXISTS trg_ai_attempts_no_update;
DROP TRIGGER IF EXISTS trg_ai_attempts_no_delete;

DELIMITER $$

CREATE TRIGGER trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only and immutable at the database layer';
END$$

CREATE TRIGGER trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only and cannot be deleted at the database layer';
END$$

CREATE TRIGGER trg_score_adj_no_update
BEFORE UPDATE ON score_adjustment_histories
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'score_adjustment_histories is append-only and immutable at the database layer';
END$$

CREATE TRIGGER trg_score_adj_no_delete
BEFORE DELETE ON score_adjustment_histories
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'score_adjustment_histories is append-only and cannot be deleted at the database layer';
END$$

CREATE TRIGGER trg_ai_attempts_no_update
BEFORE UPDATE ON ai_evaluation_attempts
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ai_evaluation_attempts is append-only and immutable at the database layer';
END$$

CREATE TRIGGER trg_ai_attempts_no_delete
BEFORE DELETE ON ai_evaluation_attempts
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ai_evaluation_attempts is append-only and cannot be deleted at the database layer';
END$$

DROP PROCEDURE IF EXISTS saras_apply_restricted_app_grants$$

CREATE PROCEDURE saras_apply_restricted_app_grants(
    IN p_schema VARCHAR(64),
    IN p_user VARCHAR(64),
    IN p_host VARCHAR(64)
)
BEGIN
    DECLARE done INT DEFAULT 0;
    DECLARE v_table VARCHAR(64);
    DECLARE cur CURSOR FOR
        SELECT TABLE_NAME
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = p_schema
          AND TABLE_TYPE = 'BASE TABLE';
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

    SET @revoke_sql = CONCAT('REVOKE ALL PRIVILEGES, GRANT OPTION FROM ''', p_user, '''@''', p_host, '''');
    PREPARE stmt FROM @revoke_sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;

    OPEN cur;
    grant_loop: LOOP
        FETCH cur INTO v_table;
        IF done = 1 THEN
            LEAVE grant_loop;
        END IF;

        IF v_table IN ('audit_logs', 'score_adjustment_histories', 'ai_evaluation_attempts') THEN
            SET @grant_sql = CONCAT(
                'GRANT SELECT, INSERT ON `', p_schema, '`.`', v_table,
                '` TO ''', p_user, '''@''', p_host, ''''
            );
        ELSE
            SET @grant_sql = CONCAT(
                'GRANT SELECT, INSERT, UPDATE, DELETE ON `', p_schema, '`.`', v_table,
                '` TO ''', p_user, '''@''', p_host, ''''
            );
        END IF;

        PREPARE stmt FROM @grant_sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END LOOP;
    CLOSE cur;

    FLUSH PRIVILEGES;
END$$

DELIMITER ;
