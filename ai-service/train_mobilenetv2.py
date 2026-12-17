"""
Training and fine-tuning pipeline for EcoLoop's 6-class MobileNetV2 waste classifier.

Dataset Directory Structure Expected:
dataset/
  Plastic/
  Paper/
  Metal/
  Glass/
  E-Waste/
  Organic/

Usage (Python 3.10 - 3.12 with TensorFlow installed):
  python train_mobilenetv2.py --data_dir ./dataset --epochs 15 --output models/ecoloop_mobilenetv2.keras
"""

import argparse
import json
from pathlib import Path

import tensorflow as tf
from tensorflow.keras import layers, models
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.applications.mobilenet_v2 import preprocess_input

EXPECTED_CLASSES = ["E-Waste", "Glass", "Metal", "Organic", "Paper", "Plastic"]


def build_model(num_classes: int = 6) -> tuple[tf.keras.Model, tf.keras.Model]:
    base_model = MobileNetV2(
        input_shape=(224, 224, 3),
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False

    inputs = layers.Input(shape=(224, 224, 3))
    x = layers.RandomFlip("horizontal")(inputs)
    x = layers.RandomRotation(0.1)(x)
    x = layers.RandomZoom(0.1)(x)
    x = layers.Lambda(preprocess_input)(x)
    x = base_model(x, training=False)
    x = layers.GlobalAveragePooling2D()(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(num_classes, activation="softmax")(x)

    model = models.Model(inputs, outputs)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model, base_model


def train(data_dir: str, epochs: int, batch_size: int, output_path: str) -> None:
    train_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        validation_split=0.2,
        subset="training",
        seed=42,
        image_size=(224, 224),
        batch_size=batch_size,
    )
    val_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        validation_split=0.2,
        subset="validation",
        seed=42,
        image_size=(224, 224),
        batch_size=batch_size,
    )

    class_names = train_ds.class_names
    print("Discovered classes:", class_names)

    autotune = tf.data.AUTOTUNE
    train_ds = train_ds.prefetch(buffer_size=autotune)
    val_ds = val_ds.prefetch(buffer_size=autotune)

    model, base_model = build_model(num_classes=len(class_names))
    callbacks = [
        tf.keras.callbacks.EarlyStopping(patience=4, restore_best_weights=True),
        tf.keras.callbacks.ReduceLROnPlateau(factor=0.3, patience=2),
    ]

    print("Phase 1: Training classification head...")
    model.fit(train_ds, validation_data=val_ds, epochs=max(1, epochs // 2), callbacks=callbacks)

    print("Phase 2: Fine-tuning top MobileNetV2 layers...")
    base_model.trainable = True
    for layer in base_model.layers[:-30]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    model.fit(train_ds, validation_data=val_ds, epochs=epochs, callbacks=callbacks)

    val_loss, val_acc = model.evaluate(val_ds, verbose=0)
    print(f"Final Validation Loss: {val_loss:.4f} | Validation Accuracy: {val_acc:.2%}")

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    model.save(str(out))
    with open(out.with_suffix(".classes.json"), "w", encoding="utf-8") as fh:
        json.dump(class_names, fh, indent=2)
    print(f"Saved model to {out} and class index to {out.with_suffix('.classes.json')}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train EcoLoop 6-class MobileNetV2 model")
    parser.add_argument("--data_dir", required=True, help="Path to 6-class waste image dataset")
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch_size", type=int, default=32)
    parser.add_argument("--output", default="models/ecoloop_mobilenetv2.keras")
    args = parser.parse_args()
    train(args.data_dir, args.epochs, args.batch_size, args.output)
