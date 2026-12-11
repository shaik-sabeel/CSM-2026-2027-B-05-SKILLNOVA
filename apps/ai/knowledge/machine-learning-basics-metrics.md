---
title: Machine Learning Basics: Supervised vs Unsupervised, Overfitting & Metrics
domain: AI, Machine Learning & RAG
source: scikit-learn User Guide
url: https://scikit-learn.org/stable/model_evaluation.html
keywords: machine learning supervised unsupervised classification regression clustering overfitting underfitting bias variance train test split cross validation precision recall f1 accuracy confusion matrix
---

# Machine Learning Basics: Supervised vs Unsupervised, Overfitting & Metrics

## Types of learning

- **Supervised**: learn from labelled examples. Classification (spam / not spam), regression (price).
- **Unsupervised**: find structure without labels. Clustering (k-means), dimensionality reduction (PCA).
- **Reinforcement**: learn by reward from actions.

## Overfitting and underfitting

- **Overfitting**: great on training data, poor on new data (memorised noise). Fix: more data, simpler model, regularisation, early stopping, dropout.
- **Underfitting**: poor on both. Fix: more features or a more powerful model.
- **Bias–variance trade-off**: simple models have high bias; complex models have high variance.

Always split data into **train / validation / test**, or use **k-fold cross-validation**. Never tune on the test set.

## Classification metrics

From the confusion matrix (TP, FP, FN, TN):

- **Accuracy** = (TP+TN)/all — misleading when classes are imbalanced.
- **Precision** = TP/(TP+FP): of the predicted positives, how many were right.
- **Recall** = TP/(TP+FN): of the real positives, how many we found.
- **F1** = 2·P·R/(P+R).

For crisis detection, **recall** matters most: missing a person at risk is worse than a false alarm.

## Interview tip

When someone says "100% accuracy", ask: on how many test examples, and were they kept separate from training?
