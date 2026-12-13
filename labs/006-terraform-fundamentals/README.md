# 006 · Terraform fundamentals

1–2/5 · 25–35 minutes · Terraform 1.5–1.x, Python 3.9+, Make

A snapshot dashboard reads Terraform outputs from three regions. Two regions cannot publish a policy. The third completes its rollout but shows the wrong retention period. Restore all three policies while preserving the cold archive.

## TL;DR

- **Learn** Compare Terraform configuration, plans, local state and module outputs.
- **Do** Restore snapshot policies for three regions while preserving the archive.
- **Test** Check each retention period and confirm that a second plan has no changes.

## Setup and tests

- **Workspace** — Run commands in this lab directory. The Make wrappers clear inherited `TF_*` settings. Use a clean shell for manual commands.
- **Scope** — The built-in `terraform_data` resource stores values in local state. No provider downloads, accounts or credentials are needed. **No backups are actually made.**

```sh
make setup
make learn
make up
make test
```

1. Expect the mailroom example to pass. The regional rollout should fail initially.
2. **Run `make test` even if `make up` fails.** Both commands automatically approve local applies for valid regions.
3. Edit `exercise/` and run `make verify`. Each command exits on completion. There is no service to stop.

## Learn with a mailroom

### 1. Inspect an applied shipment

After `make learn`, compare the resource addresses, saved receipt and public output.

```sh
terraform -chdir=learn state list
terraform -chdir=learn state show terraform_data.receipt
terraform -chdir=learn output -json shipment
```

Expect a shipment labeled `mail-maps` with two copies. Follow the references in [the mailroom configuration](learn/main.tf) from the parcel to the receipt and then to `shipment`.

### 2. Plan a change without applying it

```sh
terraform -chdir=learn plan -var='copies=3'
terraform -chdir=learn console
```

Enter these expressions one at a time. Use `exit` to release the state lock.

```text
type(var.team)
var.copies
local.label
terraform_data.receipt.output
exit
```

The plan used three copies. The console still shows two because the command-line override lasted for one invocation. Terraform automatically loads `learn/terraform.tfvars` each time.

### 3. Apply the change and restore the original values

```sh
terraform -chdir=learn apply -var='copies=3'
```

Read the diff and enter `yes`. Check that the output now shows three copies, then restore the two-copy configuration and confirm the next plan has no changes.

```sh
terraform -chdir=learn output -json shipment
make learn
terraform -chdir=learn plan
```

### How to read a Terraform module

Terraform reads the `.tf` files in one directory as a module. The root module is your entry point. A `module` block calls a child directory with a source path and inputs. Two calls can use different inputs.

This simplified example traces a single value.

```hcl
variable "team" { type = string }
locals { label = "mail-${var.team}" }
resource "terraform_data" "parcel" { input = local.label }
output "tracking" { value = terraform_data.parcel.output }
```

- **Inputs** — The caller supplies `var.team`. The expression on the right of `=` computes `local.label`.
- **Dependencies** — References determine the order of operations. Terraform can resolve a reference even if the declaration appears later in the file.
- **State** — A provider manages resource lifecycles. Here the built-in provider records resource addresses, IDs and values in `terraform.tfstate`. A new value may appear as `(known after apply)` in the plan.
- **Outputs** — A parent reads `module.<instance>.<output>`. A child's internal resource address belongs to that child.

Treat state and saved plans as sensitive. Never commit them or edit state to repair configuration.

## Investigate the snapshot dashboard

### 1. Compare expected and observed outputs

The independent roots `exercise/east`, `exercise/west` and `exercise/central` share `exercise/policy`. A shared change reaches every caller.

```sh
make up
make test
make logs
```

`make up` prints deployment diagnostics. `make test` initializes each root, applies valid configurations and compares outputs. `make logs` reads saved values that may predate a failed plan.

| Hint | Region | Required `active` output | Required `archive` output |
| --- | --- | --- | --- |
| [01](hints/issue-01/hint-1.md) | east | `{"region":"east","days":7}` | None |
| [02](hints/issue-02/hint-1.md) | west | `{"region":"west","days":30}` | None |
| [03](hints/issue-03/hint-1.md) | central | `{"region":"central","days":14}` | `{"region":"central-archive","days":180}` |

### 2. Find the first unexpected result

Predict which step fails for each region. Write down the expected type and value before inspecting the expression or state address.

```sh
make test TEST=east
terraform -chdir=exercise/east validate
terraform -chdir=exercise/west plan
terraform -chdir=exercise/central output -json
```

Use the following commands from the relevant root, or add `-chdir` as above.

| Question | Command | Evidence |
| --- | --- | --- |
| Does the CLI meet the version constraint? | `terraform version` | Compare with `required_version`. |
| Are dependencies available? | `terraform init` | Repeat after changing a module source. |
| Is formatting consistent? | `terraform fmt -check` | Use `terraform fmt` to rewrite spacing. |
| Are references valid? | `terraform validate` | For `Unsupported attribute`, inspect the highlighted field and its interface. |
| Do the inputs satisfy constraints? | `terraform plan` | For `Invalid value for variable`, compare the supplied value with the rule. |
| What is the expression's value? | `terraform console` | If the console cannot load the module, start with validation. |
| What was applied? | `terraform state list`, `terraform state show ADDRESS` | Compare persisted values with public outputs. |

The wrappers run `init`, `validate`, `plan`, `apply` and `output -json` for a successful deployment. Keep validation rules and module inputs meaningful. Avoid hardcoding dashboard outputs.

**Hints.** Select an issue number in the table to open the first hint. Try one experiment before reading the next hint in the same directory.

### 3. Verify every region

Run `make test TEST=west` or `make test TEST=central` as you go. After all three checks pass, confirm each plan reports no changes.

```sh
make verify
terraform -chdir=exercise/east plan
terraform -chdir=exercise/west plan
terraform -chdir=exercise/central plan
```

How could a successful deployment leave the wrong value on the dashboard? Which observation confirmed the cause in each region?

## Cleanup

- `make down` leaves local state intact.
- `make reset` **deletes `terraform.tfstate`, `terraform.tfstate.backup` and `.terraform/`** in the mailroom and all three regional roots. Your source edits and variable files remain.
- Run `make setup` to reinitialize after a reset. Use a fresh checkout for the original exercise files.
