"""SARAS controlled sample: correct answer to Count Even Numbers."""


def count_even(numbers):
    """Count even integers, including zero and negative even integers."""
    count = 0
    for number in numbers:
        if number % 2 == 0:
            count += 1
    return count
