Cycle dataset used to set and test the cycle prediction (Part C, modules 11 and 12)

Source: Marquette University fertility-awareness study (Richard Fehring and colleagues; first described in "Variability
        in the phases of the menstrual cycle", JOGNN 2006). 159 women, 1,665 cycles, ovulation confirmed by hormone tests.

original_FedCycleData071012.csv   The original download, unchanged.
final_cycles_cleaned.csv          The exact table the evaluation used (ml/cycle_eval.py): 8 columns, numbers converted,
                                  sorted by woman and cycle, each woman's age and BMI copied onto all her cycles.
                                  Made by ml/export_final_datasets.py.
