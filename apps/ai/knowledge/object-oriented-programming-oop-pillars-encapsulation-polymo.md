---
title: Object-Oriented Programming (OOP) Pillars: Encapsulation, Polymorphism, Inheritance & Abstraction
domain: Object-Oriented Programming
source: Refactoring Guru & Clean Code Architecture
url: https://refactoring.guru/design-patterns
keywords: oop object oriented programming encapsulation polymorphism inheritance abstraction solid class interface private public method overriding
---

# Object-Oriented Programming (OOP) Pillars: Encapsulation, Polymorphism, Inheritance & Abstraction

## Explanation

Object-Oriented Programming organizes software design around data objects rather than functions. It is anchored by Four Foundational Pillars: 1) Encapsulation: Bundling data and methods operating on that data within a class while restricting direct access using private attributes and public getters/setters. 2) Abstraction: Hiding internal implementation complexities and exposing only high-level interfaces (via Abstract Base Classes or Interfaces). 3) Inheritance: Deriving new classes from existing parent classes to promote code reusability (IS-A relationship). 4) Polymorphism: The ability of different classes to respond to the same method call with distinct implementations (Method Overriding and Duck Typing).

## Complexity

Time Complexity: O(1) method dispatch via virtual method table (vtable).

## Example

```python
from abc import ABC, abstractmethod

# 1. Abstraction: Abstract Base Class blueprint
class PaymentProcessor(ABC):
    @abstractmethod
    def process_payment(self, amount: float) -> bool:
        pass

# 2. Inheritance & Encapsulation
class StripeProcessor(PaymentProcessor):
    def __init__(self, api_key: str):
        self.__api_key = api_key  # Encapsulation: Private variable

    # 3. Polymorphism: Overriding payment method
    def process_payment(self, amount: float) -> bool:
        print(f"Processing ${amount:.2f} securely via Stripe Gateway.")
        return True

class PayPalProcessor(PaymentProcessor):
    def process_payment(self, amount: float) -> bool:
        print(f"Redirecting ${amount:.2f} payment through PayPal OAuth.")
        return True

# Polymorphic Execution
def checkout(processor: PaymentProcessor, amount: float):
    return processor.process_payment(amount)
```

## Interview tip

Interviewers love asking: 'Favor Composition over Inheritance — why?' Explain that deep inheritance hierarchies create tight coupling (fragile base class problem), whereas composition (HAS-A) allows runtime flexibility and easier unit testing.
