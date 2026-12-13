# 006 · Terraform fundamentals

1–2/5 · 25–35 minutes

## A · A policy rollout has stalled

The snapshot dashboard reads Terraform outputs for three regions. Two regions cannot publish a policy. The third finishes a rollout, but the dashboard reports an unexpected retention period. Your job is to restore the published contracts without losing the cold archive.

Use Terraform 1.5–1.x, Python 3.9+ and Make. Run everything from this lab directory. Only the built-in `terraform_data` resource is used. It stores a value in local state. **No actual backups are made.** No credentials, provider downloads or accounts are needed.

## TL;DR

- **Learn** Compare Terraform configuration, plans, local state and module outputs.
- **Do** Restore snapshot policies for three regions while preserving the archive.
- **Test** Check each retention period and confirm that a second plan has no changes.

## Setup and tests

```sh
make setup
make learn
make up
make test
```

Run `make test` even if `make up` fails. Tests apply valid roots to local state. Edit `exercise/` and run `make verify` to check all three regions.

## B · Read a configuration as a graph

Terraform reads every `.tf` file in a directory as one module. Directory boundaries matter. It does not concatenate child directories. A root module is your entry point. A `module` block instantiates a child using a source path and input arguments. You can call a module twice with different inputs.

```hcl
variable "team" { type = string }
locals { label = "mail-${var.team}" }
resource "terraform_data" "parcel" { input = local.label }
output "tracking" { value = terraform_data.parcel.output }
```

In HCL, quoted names in the block header identify declarations. The right side of `=` is an expression. Unquoted traversals read values. `var.team` is supplied by the caller. `local.label` is computed here. References form graph edges, so file order does not determine execution order. Outputs are the public interface. A parent reads `module.<instance>.<output>`. A resource address within the child is local to that child.

A provider implements the lifecycle of resource types. Providers usually talk to an API. Here the built-in provider simply records inputs and IDs in `terraform.tfstate`. The output of a new resource can be **(known after apply)** during planning. After apply, state links addresses to the instances Terraform manages. Treat state and saved plans as sensitive. Never commit them or edit them to repair configuration.

| Question | Command | Evidence |
| --- | --- | --- |
| Which tool is running? | `terraform version` | Compare with `required_version`. |
| Are modules and providers available? | `terraform init` | Initializes this root. Repeat after a source change. |
| Is the layout consistent? | `terraform fmt -check` | Lists files. Run `terraform fmt` to rewrite spacing. |
| Are references structurally valid? | `terraform validate` | Read the first diagnostic and highlighted expression. |
| What would these inputs change? | `terraform plan` | Reads state and variables, checks constraints, computes a diff. |
| What value does this expression have? | `terraform console` | Enter `type(var.team)` or `local.label`, then `exit` to release the lock. |
| What was last applied? | `terraform state list`, `terraform state show ADDRESS` | Compare persisted values with the plan and public outputs. |

An **Unsupported attribute** error usually means a traversal asked an object for a field outside its interface. **Invalid value for variable** means a supplied value failed a constraint. A clean plan can still describe an undesired policy. Compare it against the stated contract.

## C · Working example — mailroom

`learn/main.tf` declares a parcel and a receipt that depends on the parcel. `learn/terraform.tfvars` sets the default team and copy count for this root. Terraform automatically loads that filename. A command-line `-var` wins for that invocation.

```sh
make setup
make learn
terraform -chdir=learn state list
terraform -chdir=learn state show terraform_data.receipt
terraform -chdir=learn output -json shipment
terraform -chdir=learn plan -var='copies=3'
terraform -chdir=learn console
```

Expect a `mail-maps` shipment with two copies. In the console, inspect `var.copies`, `local.label`, then `terraform_data.receipt.output`. Exit. The plan with three copies left state unchanged. Run `terraform -chdir=learn apply -var='copies=3'`, read the diff, enter `yes`, then inspect the output again. Run `make learn` to return to the values in the file. A second run should converge with no changes.

The Make wrappers clear inherited `TF_*` overrides. For manual commands, use a clean shell without Terraform overrides. The equivalent sequence in any root is `terraform init`, `terraform validate`, `terraform plan`, `terraform apply`, `terraform output -json`. The wrappers automatically approve these local-only applies. Terraform exits after each command.

## D · Investigate the snapshot dashboard

```text
Regional terraform.tfvars → root module → local policy module(s)
                                            ↓
Dashboard ← root outputs ← child outputs ← local state
```

`exercise/east`, `west` and `central` are independent roots. They share `exercise/policy`. Files in a region affect that region. A change to the shared module reaches every caller.

```sh
make up
make test
make test TEST=east
terraform -chdir=exercise/east validate
terraform -chdir=exercise/west plan
terraform -chdir=exercise/central output -json
make logs
```

`make up` attempts all three deployments and prints raw diagnostics. A nonzero exit is expected initially. `make test` also initializes and applies each valid root, then reports the contract. `make logs` reads saved outputs, which can predate a failed plan.

| Check | Required active output | Other output |
| --- | --- | --- |
| 01 · east | `{"region":"east","days":7}` | None |
| 02 · west | `{"region":"west","days":30}` | None |
| 03 · central | `{"region":"central","days":14}` | `archive` stays `{"region":"central-archive","days":180}` |

Before changing each region, predict the first failing step. Decide which expression to inspect in `terraform console`, or which address to examine in state. Write down the expected type and value. A console may refuse to start if the configuration is invalid. In that case, use the validation diagnostic first. Keep rules and module inputs meaningful. Do not hardcode dashboard output or weaken the checks.

## E · Hints

Pick the matching row from the table. Open `hints/issue-01/hint-1.md` for the first observation. Continue with `hint-2.md` and `hint-3.md` only as needed. Substitute `02` or `03` for the other rows.

## F · Verify and reset

Run `make test TEST=west` or `make test TEST=central` as you go. Finish with `make verify`, then confirm a second plan shows no changes in each region. Explain how a successful deployment could still violate the dashboard contract.

`make down` leaves all state intact. `make reset` deletes only the four roots' local `terraform.tfstate`, `terraform.tfstate.backup` and `.terraform/` caches. It preserves source edits and variable files. Use `make setup` to reinitialize. If you need the original exercise files, open a fresh checkout.

## G · Review

For each region, identify the first observation that narrowed down the cause. Which command confirmed your diagnosis?
