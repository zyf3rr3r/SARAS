"""SARAS controlled sample: intentionally flawed answer to Count Even Numbers."""


def count_even(numbers):
    """Incorrectly ignores zero and negative even integers."""
    count = 0
    for number in numbers:
        if number > 0 and number % 2 == 0:
            count += 1
    return count
